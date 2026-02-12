import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, CoachEarnings } from '@/types';

/**
 * GET /api/coach/earnings?userId=xxx&period=month|all
 * Calculates earnings based on completed sessions × commission rate
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const period = searchParams.get('period') || 'all';

    if (!userId) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'User ID is required'
      }, { status: 400 });
    }

    // Get coach commission rate
    const { data: coachDetails, error: coachError } = await supabaseAdmin
      .from('coaches_details')
      .select('commission_rate')
      .eq('user_id', userId)
      .single();

    if (coachError) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Coach profile not found'
      }, { status: 404 });
    }

    const commissionRate = coachDetails.commission_rate || 0.80;
    const SESSION_BASE_RATE = 50; // USD per session

    // Get all confirmed past appointments
    const now = new Date();
    const { data: allSessions, error: sessionsError } = await supabaseAdmin
      .from('appointments')
      .select('start_time, status')
      .eq('coach_id', userId)
      .eq('status', 'confirmed')
      .lt('start_time', now.toISOString());

    if (sessionsError) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: sessionsError.message
      }, { status: 500 });
    }

    const sessions = allSessions || [];

    // This month filter
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonthSessions = sessions.filter(
      (s: { start_time: string }) => new Date(s.start_time) >= startOfMonth
    );

    // Upcoming confirmed sessions count as pending payout
    const { data: upcomingSessions } = await supabaseAdmin
      .from('appointments')
      .select('id')
      .eq('coach_id', userId)
      .eq('status', 'confirmed')
      .gte('start_time', now.toISOString());

    const pendingCount = upcomingSessions?.length || 0;

    const earnings: CoachEarnings = {
      totalEarnings: Math.round(sessions.length * SESSION_BASE_RATE * commissionRate * 100) / 100,
      thisMonth: Math.round(thisMonthSessions.length * SESSION_BASE_RATE * commissionRate * 100) / 100,
      sessionsCompleted: sessions.length,
      commissionRate,
      pendingPayout: Math.round(pendingCount * SESSION_BASE_RATE * commissionRate * 100) / 100
    };

    return NextResponse.json<ApiResponse<CoachEarnings>>({
      success: true,
      data: earnings
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: message
    }, { status: 500 });
  }
}
