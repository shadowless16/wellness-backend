import { supabaseAdmin } from './src/lib/supabase/admin';

async function checkUser(email: string) {
  const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.listUsers();
  
  if (authError) {
    console.error('Auth check error:', authError);
    return;
  }

  const user = authUser.users.find(u => u.email === email);
  if (!user) {
    console.log('User not found in auth.users');
    return;
  }

  console.log('User found in auth.users:', user.id);

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError) {
    console.error('Profile check error:', profileError);
  } else {
    console.log('Profile found:', profile);
  }
}

const emailToCheck = process.argv[2];
if (emailToCheck) {
  checkUser(emailToCheck);
} else {
  console.log('Usage: npx ts-node check_user.ts <email>');
}
