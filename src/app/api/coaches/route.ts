import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

interface CoachProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  bio: string | null;
  specialties: string[];
  calendly_link: string | null;
  commission_rate: number;
  is_approved: boolean;
}

/**
 * GET /api/coaches
 * List all approved coaches for learners to browse
 * Query params: specialty (optional filter)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const specialty = searchParams.get('specialty');

    let query = supabaseAdmin
      .from('coaches_details')
      .select(`
        user_id,
        bio,
        specialties,
        calendly_link,
        commission_rate,
        is_approved,
        profiles!inner (
          id,
          full_name,
          avatar_url
        )
      `)
      .eq('is_approved', true);

    // Filter by specialty if provided
    if (specialty) {
      query = query.contains('specialties', [specialty]);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    // Transform data to flatten profile info
    interface ProfileJoin {
      id: string;
      full_name: string;
      avatar_url: string | null;
    }

    const coaches: CoachProfile[] = data?.map(coach => {
      const profile = coach.profiles as unknown as ProfileJoin;
      return {
        id: profile.id,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        bio: coach.bio,
        specialties: coach.specialties || [],
        calendly_link: coach.calendly_link,
        commission_rate: coach.commission_rate,
        is_approved: coach.is_approved
      };
    }) || [];

    return NextResponse.json<ApiResponse<CoachProfile[]>>({
      success: true,
      data: coaches
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}