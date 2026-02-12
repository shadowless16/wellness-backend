import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

/**
 * POST /api/lms/progress
 * Updates user progress in a lesson.
 */
export async function POST(request: Request) {
  try {
    const { enrollmentId, lessonId, isCompleted, watchTimeSec } = await request.json();

    if (!enrollmentId || !lessonId) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Enrollment ID and Lesson ID are required' },
        { status: 400 }
      );
    }

    const { data: progress, error } = await supabaseAdmin
      .from('progress')
      .upsert([
        {
          enrollment_id: enrollmentId,
          lesson_id: lessonId,
          is_completed: isCompleted || false,
          watch_time_sec: watchTimeSec || 0,
          updated_at: new Date().toISOString(),
        },
      ], { onConflict: 'enrollment_id,lesson_id' }) // Assuming we added this index
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json<ApiResponse<any>>(
      { success: true, data: progress }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
