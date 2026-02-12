import { supabaseAdmin } from './src/lib/supabase/admin';

async function checkUserAndTriggers() {
  const email = 'akdavid170@gmail.com'; // From user screenshot
  
  console.log(`Checking status for: ${email}`);
  
  // 1. Check User in Auth
  const { data: { users }, error: userError } = await supabaseAdmin.auth.admin.listUsers();
  const user = users.find(u => u.email === email);
  
  if (user) {
    console.log('User found in Auth:');
    console.log(`- ID: ${user.id}`);
    console.log(`- Email Confirmed At: ${user.email_confirmed_at}`);
    console.log(`- Last Sign In: ${user.last_sign_in_at}`);
  } else {
    console.log('User NOT found in Auth.');
  }

  // 2. Check Profile
  if (user) {
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    
    if (profile) {
      console.log('Profile found:', profile);
    } else {
      console.log('Profile NOT found (Reason: ' + (profileError?.message || 'None') + ')');
    }
  }

  // 3. List Triggers
  // Note: We can't easily list triggers via Supabase JS client unless we use rpc or just trust the previous SQL ran.
  // But verifying user status is the most important step right now.
}

checkUserAndTriggers();
