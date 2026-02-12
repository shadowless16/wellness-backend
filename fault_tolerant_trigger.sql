-- ==============================================================
-- PRODUCTION-SAFE AUTH TRIGGER
-- Handling race conditions, duplicates, and transaction rollback
-- ==============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Wrap logic in a block to catch exceptions and prevent blocking Auth
  BEGIN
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
      -- Safely handle missing metadata
      COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1), 'New User'),
      'learner', -- Default role
      COALESCE(NEW.email_confirmed_at IS NOT NULL, FALSE)
    )
    -- If profile already exists for this ID (race condition), do nothing
    ON CONFLICT (id) DO NOTHING;
    
  EXCEPTION WHEN unique_violation THEN
    -- If email conflict occurs (orphaned profile with same email but different ID), 
    -- we log it but DO NOT fail the transaction. 
    -- The user will be created in Auth, and the 'onboarding' API will attempt 
    -- to resolve the profile issue or report the specific error.
    RAISE WARNING '[handle_new_user] Profile creation failed due to unique constraint violation: %', SQLERRM;
  WHEN OTHERS THEN
    -- Capture any other errors (e.g. constraints) to prevent blocking user signup
    RAISE WARNING '[handle_new_user] Profile creation failed: %', SQLERRM;
  END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-create the trigger to ensure it uses the updated function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Verify permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON TABLE public.profiles TO postgres, service_role;
-- Authenticated users need read access (usually handled by RLS, but basic grant needed)
GRANT SELECT ON TABLE public.profiles TO authenticated;

-- Comment for documentation
COMMENT ON FUNCTION public.handle_new_user IS 'Fault-tolerant trigger for creating public profiles. Logs errors instead of failing transaction.';
