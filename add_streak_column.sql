-- Add missing columns for streak tracking
DO $$ 
BEGIN
  -- Add current_streak if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'current_streak') THEN
    ALTER TABLE public.profiles ADD COLUMN current_streak INTEGER DEFAULT 0;
  END IF;

  -- Add last_log_date if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'last_log_date') THEN
    ALTER TABLE public.profiles ADD COLUMN last_log_date TIMESTAMPTZ;
  END IF;
END $$;
