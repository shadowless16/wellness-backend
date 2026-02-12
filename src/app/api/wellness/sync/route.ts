import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, MoodLog } from '@/types';

/**
 * POST /api/wellness/sync
 * Bulk syncs wellness logs from offline storage.
 */
export async function POST(request: Request) {
  try {
    const { userId, logs } = await request.json();

    if (!userId || !Array.isArray(logs)) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'User ID and logs array are required' },
        { status: 400 }
      );
    }

    // Prepare logs for insertion
    const logsToInsert = logs.map((log) => ({
      user_id: userId,
      mood_score: log.moodScore,
      feelings: log.feelings || [],
      note: log.note || null,
      logged_at: log.loggedAt || new Date().toISOString(),
    }));

    // In a real scenario, we might want to check for duplicates based on logged_at
    // But for now, we'll do a simple bulk insert.
    const { data, error } = await supabaseAdmin
      .from('mood_logs')
      .upsert(logsToInsert, { onConflict: 'user_id,logged_at' }) // Assuming we added this index, which we should if we haven't
      .select();

    if (error) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json<ApiResponse<MoodLog[]>>(
      { success: true, data: data as MoodLog[] }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
