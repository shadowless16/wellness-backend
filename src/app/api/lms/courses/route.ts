import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

/**
 * GET /api/lms/courses
 * Fetches the course catalog.
 */
export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('courses')
      .select('*')
      .eq('published', true);

    if (error) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json<ApiResponse<any[]>>(
      { success: true, data: data ?? [] }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
