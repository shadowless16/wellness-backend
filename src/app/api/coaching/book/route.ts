import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, Appointment } from '@/types';

/**
 * POST /api/coaching/book
 * Reserves a coaching slot.
 */
export async function POST(request: Request) {
  try {
    const { coachId, learnerId, startTime } = await request.json();

    if (!coachId || !learnerId || !startTime) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // 1. Create Appointment
    const { data: appointment, error } = await supabaseAdmin
      .from('appointments')
      .insert([
        {
          coach_id: coachId,
          learner_id: learnerId,
          start_time: startTime,
          status: 'confirmed', // Auto-confirming for MVP
          meet_link: `https://winbox-wellness.com/video/${Math.random().toString(36).substring(7)}`
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<Appointment>>({
      success: true,
      data: appointment as Appointment
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
