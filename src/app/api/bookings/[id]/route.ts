import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, Appointment, AppointmentWithProfiles } from '@/types';

/**
 * PATCH /api/bookings/[id]
 * Update appointment status (cancel, confirm, etc.)
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: appointmentId } = await params;
    const { status, userId } = await request.json();

    if (!appointmentId || !status || !userId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Missing required fields: appointmentId, status, userId' 
      }, { status: 400 });
    }

    // Validate status
    const validStatuses = ['pending', 'confirmed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ 
        success: false, 
        error: 'Invalid status. Must be: pending, confirmed, or cancelled' 
      }, { status: 400 });
    }

    // Get existing appointment to verify ownership
    const { data: appointment, error: fetchError } = await supabaseAdmin
      .from('appointments')
      .select('coach_id, learner_id, status')
      .eq('id', appointmentId)
      .single();

    if (fetchError) {
      return NextResponse.json({ 
        success: false, 
        error: 'Appointment not found' 
      }, { status: 404 });
    }

    // Verify user is either coach or learner
    if (appointment.coach_id !== userId && appointment.learner_id !== userId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Unauthorized to modify this appointment' 
      }, { status: 403 });
    }

    // Prevent updating already cancelled appointments
    if (appointment.status === 'cancelled') {
      return NextResponse.json({ 
        success: false, 
        error: 'Cannot modify cancelled appointment' 
      }, { status: 400 });
    }

    // Update appointment status
    const { data: updatedAppointment, error: updateError } = await supabaseAdmin
      .from('appointments')
      .update({ 
        status,
        updated_at: new Date().toISOString()
      })
      .eq('id', appointmentId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ 
        success: false, 
        error: updateError.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<Appointment>>({
      success: true,
      data: updatedAppointment as Appointment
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
 * GET /api/bookings/[id]
 * Get specific appointment details with coach and learner profiles
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: appointmentId } = await params;

    if (!appointmentId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Appointment ID is required' 
      }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('appointments')
      .select(`
        *,
        coach:profiles!coach_id (
          id,
          full_name,
          avatar_url,
          email
        ),
        learner:profiles!learner_id (
          id, 
          full_name,
          avatar_url,
          email
        )
      `)
      .eq('id', appointmentId)
      .single();

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: 'Appointment not found' 
      }, { status: 404 });
    }

    return NextResponse.json<ApiResponse<AppointmentWithProfiles>>({
      success: true,
      data: data as AppointmentWithProfiles
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}