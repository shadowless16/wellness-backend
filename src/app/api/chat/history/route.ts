import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, ChatMessage } from '@/types';

/**
 * GET /api/chat/history
 * Fetches the last 50 messages for a specific room.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const roomId = searchParams.get('roomId');
    const userId = searchParams.get('userId'); // For verification

    if (!roomId || !userId) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'roomId and userId are required' },
        { status: 400 }
      );
    }

    // 1. Verify User is in room
    const { data: room } = await supabaseAdmin
      .from('chat_rooms')
      .select('participant_ids')
      .eq('id', roomId)
      .single();

    if (!room || !room.participant_ids.includes(userId)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // 2. Fetch History
    const { data, error } = await supabaseAdmin
      .from('chat_messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<ChatMessage[]>>({
      success: true,
      data: (data || []).reverse() as ChatMessage[]
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
