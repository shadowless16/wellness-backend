import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, CoachAvailability } from '@/types';

/**
 * GET /api/coaching/slots?coachId=xxx
 * Returns available time slots for a specific coach for the next 14 days.
 * Cross-references coach_availability table with existing appointments
 * to return only genuinely open slots.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const coachId = searchParams.get('coachId');

    if (!coachId) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'coachId is required'
      }, { status: 400 });
    }

    // Verify coach is approved
    const { data: coach, error: coachError } = await supabaseAdmin
      .from('coaches_details')
      .select('is_approved')
      .eq('user_id', coachId)
      .single();

    if (coachError || !coach?.is_approved) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Coach not found or not approved'
      }, { status: 404 });
    }

    // Get coach's availability schedule
    const { data: availability, error: availError } = await supabaseAdmin
      .from('coach_availability')
      .select('*')
      .eq('coach_id', coachId)
      .eq('is_enabled', true)
      .order('day_of_week', { ascending: true })
      .order('start_time', { ascending: true });

    if (availError) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: availError.message
      }, { status: 500 });
    }

    // If no availability is set, return empty
    if (!availability || availability.length === 0) {
      return NextResponse.json<ApiResponse<string[]>>({
        success: true,
        data: []
      });
    }

    // Get existing confirmed appointments in the next 14 days
    const now = new Date();
    const twoWeeksFromNow = new Date(now);
    twoWeeksFromNow.setDate(now.getDate() + 14);

    const { data: existingAppointments } = await supabaseAdmin
      .from('appointments')
      .select('start_time')
      .eq('coach_id', coachId)
      .eq('status', 'confirmed')
      .gte('start_time', now.toISOString())
      .lte('start_time', twoWeeksFromNow.toISOString());

    const bookedTimes = new Set(
      (existingAppointments || []).map((a: { start_time: string }) => a.start_time)
    );

    // Generate slots for the next 14 days based on availability
    const slots: string[] = [];
    
    for (let dayOffset = 1; dayOffset <= 14; dayOffset++) {
      const date = new Date(now);
      date.setDate(now.getDate() + dayOffset);
      
      // JS getDay: 0=Sun, 1=Mon ... 6=Sat
      // Our DB: 0=Mon, 1=Tue ... 6=Sun
      const jsDay = date.getDay();
      const dbDay = jsDay === 0 ? 6 : jsDay - 1;

      // Find matching availability slots for this day
      const daySlots = (availability as CoachAvailability[]).filter(
        (a) => a.day_of_week === dbDay
      );

      for (const slot of daySlots) {
        // Parse start time and create 1-hour session slots
        const [startHour, startMin] = slot.start_time.split(':').map(Number);
        const [endHour, endMin] = slot.end_time.split(':').map(Number);

        let currentHour = startHour;
        let currentMin = startMin;

        while (currentHour < endHour || (currentHour === endHour && currentMin < endMin)) {
          const slotDate = new Date(date);
          slotDate.setHours(currentHour, currentMin, 0, 0);
          const slotISO = slotDate.toISOString();

          // Only add if not already booked
          if (!bookedTimes.has(slotISO)) {
            slots.push(slotISO);
          }

          // Move to next hour
          currentHour += 1;
        }
      }
    }

    return NextResponse.json<ApiResponse<string[]>>({
      success: true,
      data: slots
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: message
    }, { status: 500 });
  }
}
