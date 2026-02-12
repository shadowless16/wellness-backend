-- Add reviews table for coach ratings and feedback
CREATE TABLE IF NOT EXISTS reviews (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  coach_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  learner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Ensure one review per learner per coach per appointment
  UNIQUE(learner_id, appointment_id)
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_reviews_coach_id ON reviews(coach_id);
CREATE INDEX IF NOT EXISTS idx_reviews_learner_id ON reviews(learner_id);
CREATE INDEX IF NOT EXISTS idx_reviews_appointment_id ON reviews(appointment_id);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON reviews(rating);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews(created_at);

-- Add RLS policies
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- Learners can create and read their own reviews
CREATE POLICY "Learners can create reviews for appointments they attended" ON reviews
  FOR INSERT WITH CHECK (
    auth.uid() = learner_id AND
    EXISTS (
      SELECT 1 FROM appointments 
      WHERE id = appointment_id 
      AND learner_id = auth.uid() 
      AND status = 'confirmed'
    )
  );

-- Learners can update their own reviews
CREATE POLICY "Learners can update their own reviews" ON reviews
  FOR UPDATE USING (auth.uid() = learner_id)
  WITH CHECK (auth.uid() = learner_id);

-- Everyone can read reviews (for coach profiles)
CREATE POLICY "Anyone can read reviews" ON reviews
  FOR SELECT USING (true);

-- Coaches can read reviews about them
CREATE POLICY "Coaches can read reviews about them" ON reviews
  FOR SELECT USING (auth.uid() = coach_id);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_reviews_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_reviews_updated_at
  BEFORE UPDATE ON reviews
  FOR EACH ROW
  EXECUTE FUNCTION update_reviews_updated_at();