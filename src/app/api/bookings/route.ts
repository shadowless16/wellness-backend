import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, Appointment } from '@/types';

/**
 * POST /api/bookings
 * Create a new appointment booking between learner and coach
 * Also creates a chat room for ongoing communication
 */
export async function POST(request: Request) {
  try {
    const { 
      coachId, 
      learnerId, 
      startTime,
      meetLink 
    } = await request.json();

    if (!coachId || !learnerId || !startTime) {
      return NextResponse.json({ 
        success: false, 
        error: 'Missing required fields: coachId, learnerId, startTime' 
      }, { status: 400 });
    }

    // Validate that coach is approved
    const { data: coach, error: coachError } = await supabaseAdmin
      .from('coaches_details')
      .select('is_approved')
      .eq('user_id', coachId)
      .single();

    if (coachError || !coach?.is_approved) {
      return NextResponse.json({ 
        success: false, 
        error: 'Coach not found or not approved' 
      }, { status: 400 });
    }

    // Check for existing appointment at same time
    const { data: existingAppointment } = await supabaseAdmin
      .from('appointments')
      .select('id')
      .eq('coach_id', coachId)
      .eq('start_time', startTime)
      .eq('status', 'confirmed')
      .single();

    if (existingAppointment) {
      return NextResponse.json({ 
        success: false, 
        error: 'Time slot already booked' 
      }, { status: 409 });
    }

    // Create appointment
    const { data: appointment, error: appointmentError } = await supabaseAdmin
      .from('appointments')
      .insert([{
        coach_id: coachId,
        learner_id: learnerId,
        start_time: startTime,
        status: 'confirmed', // Auto-confirm for MVP
        meet_link: meetLink || `https://winbox-wellness.com/video/${Math.random().toString(36).substring(7)}`
      }])
      .select()
      .single();

    if (appointmentError) {
      return NextResponse.json({ 
        success: false, 
        error: appointmentError.message 
      }, { status: 500 });
    }

    // Create chat room for coach-learner communication
    const { error: chatRoomError } = await supabaseAdmin
      .from('chat_rooms')
      .insert([{
        participant_ids: [coachId, learnerId],
        type: 'coaching'
      }]);

    // Don't fail if chat room already exists or creation fails
    if (chatRoomError && !chatRoomError.message.includes('duplicate')) {
      console.warn('Failed to create chat room:', chatRoomError);
    }

    return NextResponse.json<ApiResponse<Appointment>>({
      success: true,
      data: appointment as Appointment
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
 * GET /api/bookings?userId=xxx&role=coach|learner
 * Get appointments for a specific user
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const role = searchParams.get('role');

    if (!userId || !role) {
      return NextResponse.json({ 
        success: false, 
        error: 'Missing userId or role parameter' 
      }, { status: 400 });
    }

    const column = role === 'coach' ? 'coach_id' : 'learner_id';
    const otherColumn = role === 'coach' ? 'learner_id' : 'coach_id';

    const { data, error } = await supabaseAdmin
      .from('appointments')
      .select(`
        *,
        coach:profiles!coach_id (
          id,
          full_name,
          avatar_url
        ),
        learner:profiles!learner_id (
          id, 
          full_name,
          avatar_url
        )
      `)
      .eq(column, userId)
      .order('start_time', { ascending: true });

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<Appointment[]>>({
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