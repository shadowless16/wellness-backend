import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, CoachDashboardStats, ReviewWithLearner } from '@/types';

/**
 * GET /api/coach/dashboard/stats?userId=xxx
 * Returns aggregated dashboard statistics for a coach
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'User ID is required'
      }, { status: 400 });
    }

    // Verify coach exists
    const { data: coachDetails, error: coachError } = await supabaseAdmin
      .from('coaches_details')
      .select('commission_rate, is_approved')
      .eq('user_id', userId)
      .single();

    if (coachError) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Coach profile not found'
      }, { status: 404 });
    }

    // Parallel queries for all stats
    const now = new Date().toISOString();

    const [
      appointmentsResult,
      upcomingResult,
      reviewsResult,
      recentReviewsResult
    ] = await Promise.all([
      // All confirmed appointments (completed sessions)
      supabaseAdmin
        .from('appointments')
        .select('learner_id, start_time, status')
        .eq('coach_id', userId)
        .eq('status', 'confirmed'),

      // Upcoming sessions
      supabaseAdmin
        .from('appointments')
        .select('id')
        .eq('coach_id', userId)
        .eq('status', 'confirmed')
        .gte('start_time', now),

      // All reviews for average rating
      supabaseAdmin
        .from('reviews')
        .select('rating')
        .eq('coach_id', userId),

      // Recent reviews with learner info
      supabaseAdmin
        .from('reviews')
        .select(`
          *,
          learner:profiles!learner_id (
            full_name,
            avatar_url
          )
        `)
        .eq('coach_id', userId)
        .order('created_at', { ascending: false })
        .limit(5)
    ]);

    // Calculate stats
    const appointments = appointmentsResult.data || [];
    const pastSessions = appointments.filter(
      (a: { start_time: string; status: string }) => new Date(a.start_time) < new Date()
    );
    const totalSessions = pastSessions.length;

    // Unique active learners
    const learnerIds = new Set(
      appointments.map((a: { learner_id: string }) => a.learner_id)
    );
    const activeLearners = learnerIds.size;

    // Average rating
    const reviews = reviewsResult.data || [];
    const averageRating = reviews.length > 0
      ? reviews.reduce((sum: number, r: { rating: number }) => sum + r.rating, 0) / reviews.length
      : 0;

    // Earnings estimate (sessions × flat rate × commission)
    const SESSION_BASE_RATE = 50; // Base rate per session in USD
    const commissionRate = coachDetails.commission_rate || 0.80;
    const totalEarnings = totalSessions * SESSION_BASE_RATE * commissionRate;

    const upcomingSessions = upcomingResult.data?.length || 0;
    const recentReviews = (recentReviewsResult.data || []) as ReviewWithLearner[];

    const stats: CoachDashboardStats = {
      totalSessions,
      activeLearners,
      averageRating: Math.round(averageRating * 10) / 10,
      totalEarnings: Math.round(totalEarnings * 100) / 100,
      upcomingSessions,
      recentReviews
    };

    return NextResponse.json<ApiResponse<CoachDashboardStats>>({
      success: true,
      data: stats
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: message
    }, { status: 500 });
  }
}
