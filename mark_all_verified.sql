-- Mark all existing users as verified (disable email verification)
UPDATE profiles 
SET 
  is_email_verified = true,
  is_verified = true,
  updated_at = NOW()
WHERE 
  is_email_verified = false 
  OR is_verified = false 
  OR is_email_verified IS NULL 
  OR is_verified IS NULL;