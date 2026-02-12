import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

/**
 * GET /api/wellness/stats
 * Returns aggregated stats (streak, mood avg, etc) for a user.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    // 1. Fetch Profile for streak and AI count
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('current_streak, ai_message_count')
      .eq('id', userId)
      .single();

    // 2. Fetch last 7 days mood average
    const { data: moodLogs } = await supabaseAdmin
      .from('mood_logs')
      .select('mood_score')
      .eq('user_id', userId)
      .order('logged_at', { ascending: false })
      .limit(7);

    const moodAvg = moodLogs?.length 
      ? Math.round(moodLogs.reduce((acc, m) => acc + m.mood_score, 0) / moodLogs.length * 10) / 10
      : 0;

    // 3. Fetch LMS completed lessons count
    let sessionsCompleted = 0;
    
    // First get user enrollments
    const { data: enrollments } = await supabaseAdmin
      .from('enrollments')
      .select('id')
      .eq('user_id', userId);
      
    if (enrollments && enrollments.length > 0) {
      const enrollmentIds = enrollments.map(e => e.id);
      
      const { count } = await supabaseAdmin
        .from('progress')
        .select('*', { count: 'exact', head: true })
        .in('enrollment_id', enrollmentIds)
        .eq('is_completed', true);
        
      sessionsCompleted = count || 0;
    }
    
    return NextResponse.json<ApiResponse<any>>({
      success: true,
      data: {
        streak: profile?.current_streak || 0,
        moodAverage: moodAvg,
        sessionsCompleted,
        wellnessScore: Math.round((moodAvg * 10 + (profile?.current_streak || 0)) / 2) // Composite score logic
      }
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
