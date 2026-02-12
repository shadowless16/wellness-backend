import { streamText } from 'ai';
import { mistral } from '@ai-sdk/mistral';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';
import { ApiResponse } from '@/types';

/**
 * POST /api/ai/chat
 * Empathetic AI Coach with mood-context and cost-guarding.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    
    // Debug: Log the request body
    console.log('AI Chat API - Request body:', JSON.stringify(body, null, 2));
    
    // Handle both direct API calls and AI SDK format
    let userId: string;
    let message: string;
    let roomId: string | undefined;
    
    if (body.messages && Array.isArray(body.messages)) {
      // AI SDK format
      const lastMessage = body.messages[body.messages.length - 1];
      // Handle parts structure
      if (lastMessage?.parts && Array.isArray(lastMessage.parts)) {
        const textPart = lastMessage.parts.find((part: any) => part.type === 'text');
        message = textPart?.text || '';
      } else {
        message = lastMessage?.content || '';
      }
      userId = body.userId || '';
      roomId = body.roomId;
      console.log('AI SDK format - userId:', userId, 'message:', message, 'roomId:', roomId);
    } else {
      // Direct API format
      userId = body.userId || '';
      message = body.message || '';
      roomId = body.roomId;
      console.log('Direct format - userId:', userId, 'message:', message, 'roomId:', roomId);
    }

    if (!userId || !message) {
      console.log('Missing data - userId:', userId, 'message:', message);
      return NextResponse.json({ error: 'Missing userId or message' }, { status: 400 });
    }

    // 1. Fetch Context: Profile & Streaks
    let { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    // If profile doesn't exist, just use a default profile without saving
    if (profileError || !profile) {
      console.log('Profile not found, using default profile for user:', userId);
      console.log('Profile error:', profileError);
      profile = {
        id: userId,
        full_name: 'User',
        current_streak: 0,
        ai_message_count: 0
      };
    }

    console.log('Profile loaded:', { id: profile.id, full_name: profile.full_name, ai_message_count: profile.ai_message_count });

    // Handle missing ai_message_count column gracefully
    const messageCount = profile.ai_message_count ?? 0;

    // Cost Guard: Hard Limit
    if (messageCount >= 50) {
      return NextResponse.json(
        { success: false, error: 'AI limit reached. Please upgrade to Pro.' },
        { status: 402 }
      );
    }

    // 2. Fetch Context: Recent Moods
    const { data: recentMoods } = await supabaseAdmin
      .from('mood_logs')
      .select('mood_score, feelings, logged_at')
      .eq('user_id', userId)
      .order('logged_at', { ascending: false })
      .limit(3);

    const moodContext = recentMoods?.length 
      ? recentMoods.map(m => `Score: ${m.mood_score}/10, Feelings: ${m.feelings.join(', ')}`).join('; ')
      : 'No recent logs';

    // 3. Construct System Prompt
    const systemPrompt = `You are Winbox, an empathetic wellness coach. 
User Name: ${profile.full_name}
Current Streak: ${profile.current_streak} days
Recent Mood Context: ${moodContext}

Your goal is to be supportive, professional, and concise (under 50 words). 
Use the user's mood context to provide personalized encouragement.`;

    // 4. Handle Room (AI Room)
    let finalRoomId: string;
    
    if (roomId) {
      // Use provided roomId if available
      finalRoomId = roomId;
      console.log('Using provided room:', finalRoomId);
    } else {
      // Always create a new room for new chats (no roomId provided)
      const { data: newRoom, error: roomError } = await supabaseAdmin
        .from('chat_rooms')
        .insert([{ participant_ids: [userId], type: 'support' }])
        .select()
        .single();
      
      if (roomError || !newRoom) {
        console.error('Failed to create chat room:', roomError);
        return NextResponse.json({ error: 'Failed to create chat room' }, { status: 500 });
      }
      
      finalRoomId = newRoom.id;
      console.log('Created new room for new chat:', finalRoomId);
    }

    // 5. Save User Message
    await supabaseAdmin.from('chat_messages').insert([
      { room_id: finalRoomId, sender_id: userId, content: message }
    ]);

    // 6. Call LLM (Mistral)
    // Convert message history to proper format for AI SDK
    let messages;
    if (body.messages && Array.isArray(body.messages)) {
      // Convert parts format to simple content format for Mistral
      messages = body.messages
        .map((msg: any) => ({
          role: msg.role,
          content: msg.parts?.find((part: any) => part.type === 'text')?.text || msg.content || ''
        }))
        .filter((msg: any) => msg.content && msg.content.trim().length > 0); // Filter out empty messages
    } else {
      messages = [{ role: 'user', content: message }];
    }
    
    // Ensure we have at least one message
    if (messages.length === 0) {
      messages = [{ role: 'user', content: message }];
    }
    
    console.log('Calling Mistral with:', {
      modelId: 'mistral-small-latest',
      apiKey: process.env.MISTRAL_API_KEY ? 'SET' : 'NOT_SET',
      messagesCount: messages.length,
      messages: messages.map((m: { role: string; content: string }) => ({ role: m.role, contentLength: m.content.length, contentPreview: m.content.substring(0, 50) }))
    });

    try {
      const result = streamText({
        model: mistral('mistral-small-latest'),
        system: systemPrompt,
        messages: messages,
        headers: {
          'X-Room-Id': finalRoomId, // Include room ID in response headers
        },
        onFinish: async (completion) => {
          // Save AI Response
          await supabaseAdmin.from('chat_messages').insert([
            { room_id: finalRoomId, sender_id: userId, content: completion.text } // In a real app, use a dedicated AI_BOT ID or null sender
          ]);

          // Increment Cost Guard (only if column exists)
          try {
            await supabaseAdmin
              .from('profiles')
              .update({ ai_message_count: messageCount + 1 })
              .eq('id', userId);
          } catch (error) {
            console.log('Could not update ai_message_count, column may not exist:', error);
          }
        },
      });

      const response = result.toTextStreamResponse();
      response.headers.set('X-Room-Id', finalRoomId);
      return response;
    } catch (streamError) {
      console.error('Mistral streaming error:', streamError);
      return NextResponse.json(
        { success: false, error: `AI service error: ${streamError instanceof Error ? streamError.message : 'Unknown error'}` },
        { status: 500 }
      );
    }

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
