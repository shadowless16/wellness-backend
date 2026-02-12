import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

/**
 * POST /api/admin/module
 * Adds a module to a course. Restricted to admin/coach.
 */
export async function POST(request: Request) {
  try {
    const { userId, courseId, title, sequenceOrder } = await request.json();

    if (!userId || !courseId || !title) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // 1. RBAC Check
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (!profile || (profile.role !== 'super_admin' && profile.role !== 'coach')) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Unauthorized: Admin or Coach role required' },
        { status: 403 }
      );
    }

    // 2. Create Module
    const { data: mod, error } = await supabaseAdmin
      .from('modules')
      .insert([
        {
          course_id: courseId,
          title,
          sequence_order: sequenceOrder || 1,
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json<ApiResponse<any>>(
      { success: true, data: mod },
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
