import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

/**
 * POST /api/lms/enroll
 * Enrolls a user in a course.
 */
export async function POST(request: Request) {
  try {
    const { userId, courseId } = await request.json();

    if (!userId || !courseId) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'User ID and Course ID are required' },
        { status: 400 }
      );
    }

    // Check if course exists and is published
    const { data: course, error: courseFetchError } = await supabaseAdmin
      .from('courses')
      .select('id, price')
      .eq('id', courseId)
      .eq('published', true)
      .single();

    if (courseFetchError || !course) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Course not found or not published' },
        { status: 404 }
      );
    }

    // Logic for B2B seats check would go here...

    const { data: enrollment, error: enrollError } = await supabaseAdmin
      .from('enrollments')
      .upsert([{ user_id: userId, course_id: courseId, status: 'active' }], { onConflict: 'user_id,course_id' })
      .select()
      .single();

    if (enrollError) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: enrollError.message },
        { status: 500 }
      );
    }

    return NextResponse.json<ApiResponse<any>>(
      { success: true, data: enrollment },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
