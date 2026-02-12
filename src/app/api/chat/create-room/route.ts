import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, ChatRoom } from '@/types';

/**
 * POST /api/chat/create-room
 * Creates a chat room between the current user and a target user (e.g., Coach).
 * Idempotent: returns existing room if it exists.
 */
export async function POST(request: Request) {
  try {
    const { userId, targetUserId, type } = await request.json();

    if (!userId || !targetUserId) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Both userId and targetUserId are required' },
        { status: 400 }
      );
    }

    const participants = [userId, targetUserId].sort();

    // 1. Check if room already exists
    const { data: existingRoom, error: fetchError } = await supabaseAdmin
      .from('chat_rooms')
      .select('*')
      .contains('participant_ids', participants)
      .eq('type', type || 'coaching')
      .single();

    if (existingRoom) {
      return NextResponse.json<ApiResponse<ChatRoom>>({
        success: true,
        data: existingRoom as ChatRoom
      });
    }

    // 2. Create new room
    const { data: newRoom, error: createError } = await supabaseAdmin
      .from('chat_rooms')
      .insert([
        {
          participant_ids: participants,
          type: type || 'coaching',
        },
      ])
      .select()
      .single();

    if (createError) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: createError.message },
        { status: 500 }
      );
    }

    return NextResponse.json<ApiResponse<ChatRoom>>(
      { success: true, data: newRoom as ChatRoom },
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
