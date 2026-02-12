import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

/**
 * POST /api/admin/course
 * Creates a new course shell. Restricted to admin/coach.
 */
export async function POST(request: Request) {
  try {
    const { userId, title, description, difficulty, price, published, thumbnail_url } = await request.json();

    if (!userId || !title) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'User ID and Title are required' },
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

    // 2. Create Course
    const { data: course, error } = await supabaseAdmin
      .from('courses')
      .insert([
        {
          title,
          thumbnail_url: thumbnail_url || null,
          difficulty: difficulty || 'beginner',
          price: price || 0,
          published: published || false,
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
      { success: true, data: course },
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
