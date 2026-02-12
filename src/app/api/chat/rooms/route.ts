import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, ChatRoomWithParticipants } from '@/types';

interface ChatRoomRow {
  id: string;
  participant_ids: string[];
  type: string;
  last_message_at: string;
  created_at: string;
  last_message: Array<{ content: string; created_at: string }>;
}

interface ProfileRow {
  id: string;
  full_name: string;
  avatar_url: string | null;
}

/**
 * GET /api/chat/rooms?userId=xxx&role=coach|learner
 * Returns all chat rooms where the current user is a participant,
 * enriched with participant profiles and the latest message.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const role = searchParams.get('role');

    if (!userId) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'userId is required' },
        { status: 400 }
      );
    }

    // Get chat rooms
    let query = supabaseAdmin
      .from('chat_rooms')
      .select(`
        *,
        last_message:chat_messages(
          content,
          created_at
        )
      `)
      .contains('participant_ids', [userId])
      .order('last_message_at', { ascending: false });

    // Filter by coaching type if coach role
    if (role === 'coach') {
      query = query.eq('type', 'coaching');
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    // Process rooms: get last message + participant profiles
    const roomsWithDetails = await Promise.all(
      (data || []).map(async (room: ChatRoomRow) => {
        // Get the most recent message for this room
        const { data: messages } = await supabaseAdmin
          .from('chat_messages')
          .select('content, created_at')
          .eq('room_id', room.id)
          .order('created_at', { ascending: false })
          .limit(1);

        // Get participant profiles
        const { data: profiles } = await supabaseAdmin
          .from('profiles')
          .select('id, full_name, avatar_url')
          .in('id', room.participant_ids);

        const result: ChatRoomWithParticipants = {
          id: room.id,
          participant_ids: room.participant_ids,
          type: room.type as ChatRoomWithParticipants['type'],
          last_message_at: room.last_message_at,
          created_at: room.created_at,
          last_message_content: messages?.[0]?.content || null,
          participants: (profiles || []).map((p: ProfileRow) => ({
            id: p.id,
            full_name: p.full_name,
            avatar_url: p.avatar_url
          }))
        };

        return result;
      })
    );

    return NextResponse.json<ApiResponse<ChatRoomWithParticipants[]>>({
      success: true,
      data: roomsWithDetails
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
