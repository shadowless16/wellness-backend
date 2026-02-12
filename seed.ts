import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function seed() {
  const { supabaseAdmin } = await import('./src/lib/supabase/admin');
  console.log('🌱 Seeding database...');

  // 1. Seed Organizations
  const { data: org, error: orgError } = await supabaseAdmin
    .from('organizations')
    .upsert([
      {
        name: 'Winbox Corporate',
        domain_slug: 'winbox',
        max_seats: 100,
      },
    ], { onConflict: 'domain_slug' })
    .select()
    .single();

  if (orgError) {
    console.error('Error seeding organizations:', orgError);
    return;
  }
  console.log('✅ Organizations seeded');

  // 2. Seed Courses
  const { data: course, error: courseError } = await supabaseAdmin
    .from('courses')
    .upsert([
      {
        title: 'Introduction to Mental Resilience',
        difficulty: 'beginner',
        price: 0,
        published: true,
      },
    ], { onConflict: 'title' })
    .select()
    .single();

  if (courseError) {
    console.error('Error seeding courses:', courseError);
    return;
  }
  console.log('✅ Courses seeded');

  // 3. Seed Modules for the course
  const { data: moduleData, error: moduleError } = await supabaseAdmin
    .from('modules')
    .upsert([
      {
        course_id: course.id,
        title: 'The Foundation of Resilience',
        sequence_order: 1,
      },
    ], { onConflict: 'course_id,title' })
    .select()
    .single();

  if (moduleError) {
    console.error('Error seeding modules:', moduleError);
    return;
  }
  console.log('✅ Modules seeded');

  // 4. Seed Lessons
  const { error: lessonError } = await supabaseAdmin
    .from('lessons')
    .upsert([
      {
        module_id: moduleData.id,
        title: 'What is Resilience?',
        type: 'video',
        duration_sec: 600,
      },
      {
        module_id: moduleData.id,
        title: 'Building a Growth Mindset',
        type: 'audio',
        duration_sec: 300,
      },
    ], { onConflict: 'module_id,title' });

  console.log('✅ Lessons seeded');

  // 5. Seed Badges
  const { error: badgeError } = await supabaseAdmin
    .from('badges')
    .upsert([
      {
        name: '7-Day Streak',
        code: 'streak_7',
        description: 'You logged your mood for 7 days in a row!',
      },
      {
        name: '30-Day Streak',
        code: 'streak_30',
        description: 'Monthly consistency achieved!',
      },
      {
        name: '100-Day Streak',
        code: 'streak_100',
        description: 'You are a wellness legend!',
      },
    ], { onConflict: 'code' });

  if (badgeError) {
    console.error('Error seeding badges:', badgeError);
    return;
  }
  console.log('✅ Badges seeded');

  console.log('🚀 Seeding completed successfully!');
}

seed().catch(console.error);
