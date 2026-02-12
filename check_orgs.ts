import { supabaseAdmin } from './src/lib/supabase/admin';

async function checkOrgs() {
  const { data, error } = await supabaseAdmin.from('organizations').select('*');
  if (error) {
    console.error('Org check error:', error);
  } else {
    console.log('Organizations:', data);
  }
}

checkOrgs();
