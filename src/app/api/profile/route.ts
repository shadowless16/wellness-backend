import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, Profile } from '@/types';

/**
 * GET /api/profile
 * Fetches the user profile by userId.
 * 
 * PATCH /api/profile
 * Updates the user profile.
 */

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<Profile>>({
      success: true,
      data: data as Profile
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { userId, ...updates } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      console.error('[PROFILE_UPDATE_ERROR]', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    console.log('[PROFILE_UPDATE_SUCCESS]', userId);

    return NextResponse.json<ApiResponse<Profile>>({
      success: true,
      data: data as Profile
    });
  } catch (error: unknown) {
    console.error('[PROFILE_UPDATE_EXCEPTION]', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
