import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, CoachAvailability } from '@/types';

interface AvailabilitySlot {
  start: string;
  end: string;
}

interface DaySchedule {
  day_of_week: number;
  enabled: boolean;
  slots: AvailabilitySlot[];
}

/**
 * GET /api/coach/availability?userId=xxx
 * Returns the coach's weekly availability schedule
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

    const { data, error } = await supabaseAdmin
      .from('coach_availability')
      .select('*')
      .eq('coach_id', userId)
      .order('day_of_week', { ascending: true })
      .order('start_time', { ascending: true });

    if (error) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: error.message
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<CoachAvailability[]>>({
      success: true,
      data: (data || []) as CoachAvailability[]
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: message
    }, { status: 500 });
  }
}

/**
 * PUT /api/coach/availability
 * Bulk-upsert the entire weekly schedule
 * Body: { userId: string, schedule: DaySchedule[] }
 */
export async function PUT(request: Request) {
  try {
    const { userId, schedule } = await request.json() as { 
      userId: string; 
      schedule: DaySchedule[] 
    };

    if (!userId || !schedule || !Array.isArray(schedule)) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Missing required fields: userId, schedule'
      }, { status: 400 });
    }

    // Verify coach exists
    const { data: coach, error: coachError } = await supabaseAdmin
      .from('coaches_details')
      .select('user_id')
      .eq('user_id', userId)
      .single();

    if (coachError) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Coach profile not found'
      }, { status: 404 });
    }

    // Delete existing availability for this coach
    await supabaseAdmin
      .from('coach_availability')
      .delete()
      .eq('coach_id', userId);

    // Build rows for insertion
    const rows: Array<{
      coach_id: string;
      day_of_week: number;
      start_time: string;
      end_time: string;
      is_enabled: boolean;
    }> = [];

    for (const day of schedule) {
      if (day.slots.length === 0) {
        // Insert a disabled placeholder so we remember the state
        rows.push({
          coach_id: userId,
          day_of_week: day.day_of_week,
          start_time: '09:00',
          end_time: '17:00',
          is_enabled: false
        });
      } else {
        for (const slot of day.slots) {
          rows.push({
            coach_id: userId,
            day_of_week: day.day_of_week,
            start_time: slot.start,
            end_time: slot.end,
            is_enabled: day.enabled
          });
        }
      }
    }

    const { data, error } = await supabaseAdmin
      .from('coach_availability')
      .insert(rows)
      .select();

    if (error) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: error.message
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<CoachAvailability[]>>({
      success: true,
      data: (data || []) as CoachAvailability[]
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: message
    }, { status: 500 });
  }
}
