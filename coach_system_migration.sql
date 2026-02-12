-- ==========================================================
-- COACH SYSTEM MIGRATION (Self-Contained)
-- Run this in Supabase SQL Editor
-- ==========================================================

-- 1. Ensure appointment_status enum exists
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'appointment_status') THEN
        CREATE TYPE appointment_status AS ENUM ('pending', 'confirmed', 'cancelled');
    END IF;
END $$;

-- 2. Ensure appointments table exists (prerequisite for reviews)
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  learner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  start_time TIMESTAMPTZ NOT NULL,
  status appointment_status DEFAULT 'pending',
  session_type TEXT DEFAULT 'chat',
  meet_link TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Ensure reviews table exists (prerequisite for indexes)
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  learner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(coach_id, learner_id, appointment_id)
);

-- 4. Coach Availability (Weekly Schedule)
CREATE TABLE IF NOT EXISTS public.coach_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  day_of_week INTEGER CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(coach_id, day_of_week, start_time)
);

-- Enable RLS
ALTER TABLE public.coach_availability ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "coach_read_own_availability" ON public.coach_availability;
CREATE POLICY "coach_read_own_availability" ON public.coach_availability
  FOR SELECT USING (auth.uid() = coach_id);

DROP POLICY IF EXISTS "coach_manage_own_availability" ON public.coach_availability;
CREATE POLICY "coach_manage_own_availability" ON public.coach_availability
  FOR ALL USING (auth.uid() = coach_id);

DROP POLICY IF EXISTS "public_read_enabled_availability" ON public.coach_availability;
CREATE POLICY "public_read_enabled_availability" ON public.coach_availability
  FOR SELECT USING (is_enabled = TRUE);

-- 5. Coach Notification Settings
CREATE TABLE IF NOT EXISTS public.coach_notification_settings (
  coach_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  email_notifications BOOLEAN DEFAULT TRUE,
  push_notifications BOOLEAN DEFAULT FALSE,
  session_reminders BOOLEAN DEFAULT TRUE,
  marketing_emails BOOLEAN DEFAULT FALSE,
  public_profile BOOLEAN DEFAULT TRUE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.coach_notification_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "coach_read_own_notification_settings" ON public.coach_notification_settings;
CREATE POLICY "coach_read_own_notification_settings" ON public.coach_notification_settings
  FOR SELECT USING (auth.uid() = coach_id);

DROP POLICY IF EXISTS "coach_manage_own_notification_settings" ON public.coach_notification_settings;
CREATE POLICY "coach_manage_own_notification_settings" ON public.coach_notification_settings
  FOR ALL USING (auth.uid() = coach_id);

-- 6. Add total_earnings to coaches_details
ALTER TABLE public.coaches_details
  ADD COLUMN IF NOT EXISTS total_earnings NUMERIC DEFAULT 0;

-- 7. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_coach_availability_coach_day ON public.coach_availability(coach_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_appointments_coach_id ON public.appointments(coach_id);
CREATE INDEX IF NOT EXISTS idx_appointments_learner_id ON public.appointments(learner_id);
CREATE INDEX IF NOT EXISTS idx_reviews_coach_id ON public.reviews(coach_id);
