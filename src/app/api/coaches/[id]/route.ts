import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, Review } from '@/types';

interface ReviewWithLearner extends Review {
  learner?: {
    full_name: string;
    avatar_url: string | null;
  };
}

interface DetailedCoachProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  email: string;
  bio: string | null;
  specialties: string[];
  calendly_link: string | null;
  commission_rate: number;
  is_approved: boolean;
  created_at: string;
  reviews?: ReviewWithLearner[];
}

/**
 * GET /api/coaches/[id]
 * Get detailed profile of a specific coach
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: coachId } = await params;

    if (!coachId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Coach ID is required' 
      }, { status: 400 });
    }

    // 1. Fetch coach details
    const { data, error } = await supabaseAdmin
      .from('coaches_details')
      .select(`
        bio,
        specialties,
        calendly_link,
        commission_rate,
        is_approved,
        created_at,
        profiles!inner (
          id,
          full_name,
          avatar_url,
          email
        )
      `)
      .eq('user_id', coachId)
      .eq('is_approved', true)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ 
          success: false, 
          error: 'Coach not found' 
        }, { status: 404 });
      }
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    // 2. Fetch reviews
    const { data: reviews } = await supabaseAdmin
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

    // Transform data to flatten profile info
    // Supabase inner join with .single() returns the related table as an object,
    // but TS infers it as an array. We cast here for type safety.
    interface ProfileJoin {
      id: string;
      full_name: string;
      avatar_url: string | null;
      email: string;
    }
    const profile = data.profiles as unknown as ProfileJoin;

    const coach: DetailedCoachProfile = {
      id: profile.id,
      full_name: profile.full_name,
      avatar_url: profile.avatar_url,
      email: profile.email,
      bio: data.bio,
      specialties: data.specialties || [],
      calendly_link: data.calendly_link,
      commission_rate: data.commission_rate,
      is_approved: data.is_approved,
      created_at: data.created_at,
      reviews: reviews || []
    };

    return NextResponse.json<ApiResponse<DetailedCoachProfile>>({
      success: true,
      data: coach
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}