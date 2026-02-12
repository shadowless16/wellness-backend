import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, Review } from '@/types';

interface ReviewWithLearner extends Review {
  learner?: {
    full_name: string;
    avatar_url: string | null;
  };
}

/**
 * POST /api/reviews
 * Create a new review for a coach after an appointment
 */
export async function POST(request: Request) {
  try {
    const { 
      coachId, 
      learnerId, 
      appointmentId,
      rating, 
      comment 
    } = await request.json();

    if (!coachId || !learnerId || !rating || rating < 1 || rating > 5) {
      return NextResponse.json({ 
        success: false, 
        error: 'Missing required fields or invalid rating (must be 1-5)' 
      }, { status: 400 });
    }

    // Verify appointment exists and learner attended
    if (appointmentId) {
      const { data: appointment, error: appointmentError } = await supabaseAdmin
        .from('appointments')
        .select('coach_id, learner_id, status')
        .eq('id', appointmentId)
        .eq('learner_id', learnerId)
        .eq('coach_id', coachId)
        .eq('status', 'confirmed')
        .single();

      if (appointmentError) {
        return NextResponse.json({ 
          success: false, 
          error: 'Appointment not found or not eligible for review' 
        }, { status: 400 });
      }

      // Check if review already exists for this appointment
      const { data: existingReview } = await supabaseAdmin
        .from('reviews')
        .select('id')
        .eq('learner_id', learnerId)
        .eq('appointment_id', appointmentId)
        .single();

      if (existingReview) {
        return NextResponse.json({ 
          success: false, 
          error: 'Review already exists for this appointment' 
        }, { status: 409 });
      }
    }

    // Create review
    const { data: review, error } = await supabaseAdmin
      .from('reviews')
      .insert([{
        coach_id: coachId,
        learner_id: learnerId,
        appointment_id: appointmentId,
        rating,
        comment: comment || null
      }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<Review>>({
      success: true,
      data: review as Review
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}

/**
 * GET /api/reviews?coachId=xxx
 * Get reviews for a specific coach
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const coachId = searchParams.get('coachId');
    const limit = searchParams.get('limit');

    if (!coachId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Coach ID is required' 
      }, { status: 400 });
    }

    let query = supabaseAdmin
      .from('reviews')
      .select(`
        *,
        learner:profiles!learner_id (
          full_name,
          avatar_url
        )
      `)
      .eq('coach_id', coachId)
      .order('created_at', { ascending: false });

    if (limit) {
      const limitNum = parseInt(limit);
      if (!isNaN(limitNum) && limitNum > 0) {
        query = query.limit(limitNum);
      }
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<ReviewWithLearner[]>>({
      success: true,
      data: data || []
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}