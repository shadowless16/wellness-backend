import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

/**
 * GET /api/cron/reminders
 * Trigger point for daily reflection reminders.
 * Must be called with a CRON_SECRET header.
 */
export async function GET(request: Request) {
  try {
    // 1. Security Check
    const authHeader = request.headers.get('Authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. Query candidates (users who haven't logged in > 24h)
    // We filter for daily_reminder setting too
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    
    const { data: users, error } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, current_streak, notification_settings')
      .or(`last_log_date.lt.${twentyFourHoursAgo},last_log_date.is.null`)
      .limit(50); // Batching

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const candidates = users.filter(u => u.notification_settings?.daily_reminder !== false);

    // 3. Execute Send (Resend API Placeholder)
    console.log(`🔔 Sending reminders to ${candidates.length} users...`);
    
    const results = candidates.map(user => {
      // Here you would call Resend:
      // resend.emails.send({ ... })
      return { id: user.id, email: user.email, status: 'sent_placeholder' };
    });

    return NextResponse.json<ApiResponse<any>>({
      success: true,
      data: {
        total_processed: users.length,
        reminders_triggered: results.length,
        results
      }
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
