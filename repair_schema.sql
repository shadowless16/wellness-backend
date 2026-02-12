-- ==========================================================
-- SCHEMA REPAIR: Add Missing Columns to Profiles
-- ==========================================================

DO $$ 
BEGIN
  -- Add is_email_verified if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'is_email_verified') THEN
    ALTER TABLE public.profiles ADD COLUMN is_email_verified BOOLEAN DEFAULT FALSE;
  END IF;

  -- Add is_phone_verified if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'is_phone_verified') THEN
    ALTER TABLE public.profiles ADD COLUMN is_phone_verified BOOLEAN DEFAULT FALSE;
  END IF;

  -- Add phone_number if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'phone_number') THEN
    ALTER TABLE public.profiles ADD COLUMN phone_number TEXT;
  END IF;

  -- Add last_login if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'last_login') THEN
    ALTER TABLE public.profiles ADD COLUMN last_login TIMESTAMPTZ;
  END IF;

  -- Add status if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'status') THEN
     -- Ensure enum exists first
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_status') THEN
        CREATE TYPE user_status AS ENUM ('active', 'banned', 'suspended');
    END IF;
    ALTER TABLE public.profiles ADD COLUMN status user_status DEFAULT 'active';
  END IF;

  -- Add onboarding_data if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'onboarding_data') THEN
    ALTER TABLE public.profiles ADD COLUMN onboarding_data JSONB DEFAULT '{}'::jsonb;
  END IF;

END $$;

-- ==========================================================
-- 2. REVIEWS TABLE
-- ==========================================================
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

-- ==========================================================
-- 3. TRIGGER UPDATE: Role Metadata Support
-- ==========================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    target_role public.user_role;
BEGIN
    -- Extract role from metadata, default to 'learner'
    BEGIN
        target_role := (NEW.raw_user_meta_data->>'role')::public.user_role;
    EXCEPTION WHEN OTHERS THEN
        target_role := 'learner'::public.user_role;
    END;

    INSERT INTO public.profiles (
        id, 
        email, 
        full_name, 
        role,
        is_email_verified
    )
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
        target_role,
        COALESCE(NEW.email_confirmed_at IS NOT NULL, FALSE)
    )
    ON CONFLICT (id) DO UPDATE SET
        role = EXCLUDED.role,
        full_name = EXCLUDED.full_name;
        
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-create trigger just in case
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RERUN: Manually verify the user now that column exists
UPDATE public.profiles 
SET is_email_verified = TRUE,
    role = 'learner'
WHERE email = 'akdavid170@gmail.com';
