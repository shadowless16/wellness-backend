import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

/**
 * POST /api/admin/lesson
 * Links a media URL to a lesson.
 */
export async function POST(request: Request) {
  try {
    const { userId, moduleId, title, type, mediaUrl, duration } = await request.json();

    // 1. RBAC Check
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (!profile || (profile.role !== 'super_admin' && profile.role !== 'coach')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // 2. Create Lesson
    const { data: lesson, error } = await supabaseAdmin
      .from('lessons')
      .insert([
        {
          module_id: moduleId,
          title,
          type: type || 'video',
          media_url: mediaUrl,
          duration_sec: duration || 0,
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<any>>({ success: true, data: lesson }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
