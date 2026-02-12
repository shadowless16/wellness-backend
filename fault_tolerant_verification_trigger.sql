-- ==============================================================
-- PRODUCTION-SAFE VERIFICATION SYNC TRIGGER
-- Wraps verification logic in a transaction block to prevent blocking Auth updates
-- ==============================================================

CREATE OR REPLACE FUNCTION public.handle_user_verification_update()
RETURNS TRIGGER AS $$
BEGIN
  BEGIN
    -- Sync email verification
    IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
      UPDATE public.profiles
      SET is_email_verified = TRUE, updated_at = NOW()
      WHERE id = NEW.id;
    END IF;
    
    -- Sync phone verification
    IF OLD.phone_confirmed_at IS NULL AND NEW.phone_confirmed_at IS NOT NULL THEN
      UPDATE public.profiles
      SET is_phone_verified = TRUE, updated_at = NOW()
      WHERE id = NEW.id;
    END IF;
    
    -- Sync last sign in
    IF NEW.last_sign_in_at IS NOT NULL AND (OLD.last_sign_in_at IS NULL OR NEW.last_sign_in_at > OLD.last_sign_in_at) THEN
      UPDATE public.profiles
      SET last_login = NEW.last_sign_in_at, updated_at = NOW()
      WHERE id = NEW.id;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Capture any errors to prevent blocking the user verification
    RAISE WARNING '[handle_user_verification_update] Error: %', SQLERRM;
  END;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-create the trigger to ensure it uses the updated function
DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;

CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_verification_update();
