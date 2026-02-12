# Temporary Fix - Disable Email Confirmation

## In Supabase Dashboard:
1. Go to Authentication → Settings → Email Auth
2. Set "Enable email confirmations" to **OFF**
3. This allows users to sign up without email verification

## For Production:
- Set up proper SMTP configuration
- Enable email confirmation
- Configure email templates properly

## Current Issue:
- Multiple user IDs for same email suggests signup is creating new accounts
- Email not being sent prevents confirmation
- Users can't complete signup flow

## Quick Test:
Try signing up with a different email to see if the issue persists.