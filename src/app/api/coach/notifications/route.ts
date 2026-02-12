import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, CoachNotificationSettings } from '@/types';

/**
 * GET /api/coach/notifications?userId=xxx
 * Returns current notification preferences
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'User ID is required'
      }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('coach_notification_settings')
      .select('*')
      .eq('coach_id', userId)
      .single();

    if (error) {
      // If no settings exist, return defaults
      if (error.code === 'PGRST116') {
        const defaults: CoachNotificationSettings = {
          coach_id: userId,
          email_notifications: true,
          push_notifications: false,
          session_reminders: true,
          marketing_emails: false,
          public_profile: true,
          updated_at: new Date().toISOString()
        };
        return NextResponse.json<ApiResponse<CoachNotificationSettings>>({
          success: true,
          data: defaults
        });
      }
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: error.message
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<CoachNotificationSettings>>({
      success: true,
      data: data as CoachNotificationSettings
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: message
    }, { status: 500 });
  }
}

/**
 * PUT /api/coach/notifications
 * Update notification preferences (upsert)
 */
export async function PUT(request: Request) {
  try {
    const body = await request.json() as {
      userId: string;
      email_notifications?: boolean;
      push_notifications?: boolean;
      session_reminders?: boolean;
      marketing_emails?: boolean;
      public_profile?: boolean;
    };

    const { userId, ...settings } = body;

    if (!userId) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'User ID is required'
      }, { status: 400 });
    }

    // Upsert: create if not exists, update if exists
    const { data, error } = await supabaseAdmin
      .from('coach_notification_settings')
      .upsert({
        coach_id: userId,
        ...settings,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'coach_id'
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: error.message
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<CoachNotificationSettings>>({
      success: true,
      data: data as CoachNotificationSettings
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: message
    }, { status: 500 });
  }
}
