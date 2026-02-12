import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

interface ReviewWithLearner {
  id: string;
  coach_id: string;
  learner_id: string;
  appointment_id: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  learner: {
    full_name: string;
    avatar_url: string | null;
  };
}

interface ReviewStats {
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
  reviews: ReviewWithLearner[];
}

/**
 * GET /api/coaches/[id]/reviews
 * Get reviews and statistics for a specific coach
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: coachId } = await params;
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit') || '10';

    if (!coachId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Coach ID is required' 
      }, { status: 400 });
    }

    // Get reviews with learner info
    const { data: reviews, error: reviewsError } = await supabaseAdmin
      .from('reviews')
      .select(`
        *,
        learner:profiles!learner_id (
          full_name,
          avatar_url
        )
      `)
      .eq('coach_id', coachId)
      .order('created_at', { ascending: false })
      .limit(parseInt(limit));

    if (reviewsError) {
      return NextResponse.json({ 
        success: false, 
        error: reviewsError.message 
      }, { status: 500 });
    }

    if (!reviews || reviews.length === 0) {
      return NextResponse.json<ApiResponse<ReviewStats>>({
        success: true,
        data: {
          averageRating: 0,
          totalReviews: 0,
          ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
          reviews: []
        }
      });
    }

    // Calculate statistics
    const totalReviews = reviews.length;
    const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
    const averageRating = Math.round((totalRating / totalReviews) * 10) / 10;

    const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviews.forEach(review => {
      ratingDistribution[review.rating as keyof typeof ratingDistribution]++;
    });

    const reviewStats: ReviewStats = {
      averageRating,
      totalReviews,
      ratingDistribution,
      reviews: reviews as ReviewWithLearner[]
    };

    return NextResponse.json<ApiResponse<ReviewStats>>({
      success: true,
      data: reviewStats
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}