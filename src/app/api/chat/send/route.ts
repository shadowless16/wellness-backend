import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, ChatMessage } from '@/types';

/**
 * POST /api/chat/send
 * Sends a message within a chat room.
 * Security: Verifies sender is a participant.
 */
export async function POST(request: Request) {
  try {
    const { userId, roomId, content } = await request.json();

    if (!userId || !roomId || !content) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // 1. Security Check: Is user a participant?
    const { data: room, error: roomError } = await supabaseAdmin
      .from('chat_rooms')
      .select('participant_ids')
      .eq('id', roomId)
      .single();

    if (roomError || !room) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Chat room not found' },
        { status: 404 }
      );
    }

    if (!room.participant_ids.includes(userId)) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Unauthorized: You are not a participant in this room' },
        { status: 403 }
      );
    }

    // 2. Insert Message
    const { data: message, error: msgError } = await supabaseAdmin
      .from('chat_messages')
      .insert([
        {
          room_id: roomId,
          sender_id: userId,
          content,
        },
      ])
      .select()
      .single();

    if (msgError) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: msgError.message },
        { status: 500 }
      );
    }

    // 3. Update room's last_message_at
    await supabaseAdmin
      .from('chat_rooms')
      .update({ last_message_at: new Date().toISOString() })
      .eq('id', roomId);

    return NextResponse.json<ApiResponse<ChatMessage>>(
      { success: true, data: message as ChatMessage },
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
