/**
 * Seed Script: Create a test coach user
 * 
 * Usage: node scripts/seed-coach.js
 * 
 * Requires env vars: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 * (reads from .env.local automatically via dotenv)
 * 
 * Creates:
 *  - Auth user: coach@test.com / coach123456
 *  - Profile with role: 'coach'
 *  - Coach details with is_approved: true
 */

const { createClient } = require('@supabase/supabase-js');

// Try loading .env.local
try { require('dotenv').config({ path: '.env.local' }); } catch (_) {}
try { require('dotenv').config(); } catch (_) {}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing env vars: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  console.error('   Make sure .env.local exists in the wellness-backend directory');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const COACH_EMAIL = 'coach@test.com';
const COACH_PASSWORD = 'coach123456';
const COACH_NAME = 'Dr. Sarah Mitchell';

async function seedCoach() {
  console.log('🌱 Seeding test coach account...\n');

  // Step 1: Create auth user
  console.log('1️⃣  Creating auth user...');
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email: COACH_EMAIL,
    password: COACH_PASSWORD,
    email_confirm: true, // Skip email verification
    user_metadata: { full_name: COACH_NAME, role: 'coach' }
  });

  if (authError) {
    // If user already exists, fetch them instead
    if (authError.message.includes('already been registered') || authError.message.includes('already exists')) {
      console.log('   ⚠️  User already exists, fetching...');
      const { data: users } = await supabase.auth.admin.listUsers();
      const existing = users?.users?.find(u => u.email === COACH_EMAIL);
      if (!existing) {
        console.error('❌ Could not find existing user');
        process.exit(1);
      }
      console.log(`   ✅ Found existing user: ${existing.id}`);
      await ensureProfile(existing.id);
      await ensureCoachDetails(existing.id);
      printSuccess();
      return;
    }
    console.error('❌ Auth error:', authError.message);
    process.exit(1);
  }

  const userId = authData.user.id;
  console.log(`   ✅ Created user: ${userId}`);

  // Step 2: Create profile
  await ensureProfile(userId);

  // Step 3: Create coach details
  await ensureCoachDetails(userId);

  printSuccess();
}

async function ensureProfile(userId) {
  console.log('2️⃣  Ensuring profile exists...');
  
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .single();

  if (existing) {
    // Update role to coach
    const { error } = await supabase
      .from('profiles')
      .update({ role: 'coach', full_name: COACH_NAME })
      .eq('id', userId);
    
    if (error) console.error('   ⚠️  Profile update error:', error.message);
    else console.log('   ✅ Profile updated with coach role');
  } else {
    const { error } = await supabase
      .from('profiles')
      .insert({ id: userId, role: 'coach', full_name: COACH_NAME });
    
    if (error) console.error('   ⚠️  Profile insert error:', error.message);
    else console.log('   ✅ Profile created');
  }
}

async function ensureCoachDetails(userId) {
  console.log('3️⃣  Ensuring coach details exist...');
  
  const { data: existing } = await supabase
    .from('coaches_details')
    .select('user_id')
    .eq('user_id', userId)
    .single();

  if (existing) {
    const { error } = await supabase
      .from('coaches_details')
      .update({ is_approved: true })
      .eq('user_id', userId);
    
    if (error) console.error('   ⚠️  Coach details update error:', error.message);
    else console.log('   ✅ Coach details updated (approved)');
  } else {
    const { error } = await supabase
      .from('coaches_details')
      .insert({
        user_id: userId,
        bio: 'Certified wellness coach with 10+ years of experience in mindfulness, stress management, and personal development. I help professionals find balance and achieve peak performance.',
        specialties: ['Life Coaching', 'Mindfulness', 'Stress Management', 'Career Coaching'],
        verification_docs: [],
        calendly_link: null,
        is_approved: true,
        commission_rate: 0.80
      });
    
    if (error) console.error('   ⚠️  Coach details insert error:', error.message);
    else console.log('   ✅ Coach details created (approved)');
  }
}

function printSuccess() {
  console.log('\n' + '='.repeat(45));
  console.log('🎉 Test coach account ready!\n');
  console.log(`   📧 Email:    ${COACH_EMAIL}`);
  console.log(`   🔑 Password: ${COACH_PASSWORD}`);
  console.log(`   👤 Name:     ${COACH_NAME}`);
  console.log(`   ✅ Status:   Approved Coach`);
  console.log('\n' + '='.repeat(45));
}

seedCoach().catch(err => {
  console.error('❌ Unexpected error:', err);
  process.exit(1);
});
