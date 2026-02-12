const { createClient } = require('@supabase/supabase-js');

// Use the credentials from .env.local (wellness-backend)
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://vczhdsuvditnkcesiauh.supabase.co';
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjemhkc3V2ZGl0bmtjZXNpYXVoIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MDEyNTMyMywiZXhwIjoyMDg1NzAxMzIzfQ.C9fUaxbdlP9e2cEmGQAGRXdtvO9w8xh9PhbOhSUXjKg';

const supabase = createClient(url, key);

async function inspectTable() {
  console.log('Inspecting profiles table...');
  // We can't easily DESCRIBE TABLE via client, but we can try to select a single row and see keys
  // Or simpler: just try to select the specific column and catch the error to confirm.
  
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error fetching profiles:', error);
    return;
  }

  if (data && data.length > 0) {
    console.log('Columns found in first row:', Object.keys(data[0]));
  } else {
    console.log('No rows found. Attempting to insert dummy to check schema is harder.');
    // Fallback: try to select likely columns explicitly
    const columnsToCheck = ['id', 'email', 'is_email_verified', 'is_verified'];
    const { error: colError } = await supabase.from('profiles').select(columnsToCheck.join(',')).limit(1);
    if(colError) {
        console.error("Column check failed:", colError.message);
    } else {
        console.log("All checked columns exist.");
    }
  }
}

inspectTable();
