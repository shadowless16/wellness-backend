-- Add ai_message_count column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS ai_message_count INTEGER DEFAULT 0;

-- Update existing profiles to have ai_message_count = 0
UPDATE profiles SET ai_message_count = 0 WHERE ai_message_count IS NULL;