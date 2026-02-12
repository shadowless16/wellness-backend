import { supabaseAdmin } from './src/lib/supabase/admin';

async function listRecentUsers() {
  const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.listUsers();
  
  if (authError) {
    console.error('Auth check error:', authError);
    return;
  }

  const sortedUsers = authUser.users.sort((a, b) => 
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  console.log('Top 5 recent users:');
  sortedUsers.slice(0, 5).forEach(u => {
    console.log(`ID: ${u.id}, Email: ${u.email}, Created: ${u.created_at}`);
  });
}

listRecentUsers();
