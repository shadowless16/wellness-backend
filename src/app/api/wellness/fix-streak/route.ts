
import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const { userId } = await req.json();

    if (!userId) {
      return NextResponse.json({ success: false, error: 'User ID required' }, { status: 400 });
    }

    // 1. Fetch ALL logs, ordered by date descending
    const { data: logs, error } = await supabaseAdmin
      .from('mood_logs')
      .select('logged_at')
      .eq('user_id', userId)
      .order('logged_at', { ascending: false });

    if (error) throw error;

    if (!logs || logs.length === 0) {
      // No logs -> Streak 0
      await supabaseAdmin.from('profiles').update({ current_streak: 0 }).eq('id', userId);
      return NextResponse.json({ success: true, streak: 0, message: 'No logs found, streak reset to 0' });
    }

    // 2. Normalize dates to unique YYYY-MM-DD strings
    const uniqueDates = Array.from(new Set(logs.map(log => {
      const d = new Date(log.logged_at);
      return d.toISOString().split('T')[0]; // UTC date string
    }))).sort().reverse(); // Sort descending (newest first)

    // 3. Calculate Streak
    // Logic: Look for consecutive days starting from "today" or "yesterday" relative to the MOST RECENT LOG.
    // Actually, streak is consecutive days ending at "most recent log".
    // If most recent log is today -> streak is active.
    // If most recent log was yesterday -> streak is active.
    // If most recent log was 2 days ago -> streak is broken (0? or just frozen? Usually 0 if misses a day).
    // But for "Active Streak", usually it means "current run".
    // Let's count consecutive days from the LATEST log backwards.
    // If the latest log is older than yesterday, the *current* active streak is technically 0 (broken).
    // BUT we usually want to show the streak *of that run*. 
    // However, typical apps show 0 if you missed yesterday and today.
    // Let's start with the latest log.
    
    // Check if the latest log is "today" or "yesterday" (UTC).
    const today = new Date().toISOString().split('T')[0];
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = yesterdayDate.toISOString().split('T')[0];

    const lastLogDate = uniqueDates[0];
    
    // If the last log is older than yesterday, the active streak is 0.
    // (Unless we want to be lenient and show the "last known streak" but usually users expect 0).
    // Strict mode:
    let currentStreak = 0;
    if (lastLogDate === today || lastLogDate === yesterday) {
        // Streak is alive
        currentStreak = 1;
        // Check previous days
        for (let i = 0; i < uniqueDates.length - 1; i++) {
            const current = new Date(uniqueDates[i]);
            const next = new Date(uniqueDates[i+1]);
            
            // Diff in days
            const diffTime = current.getTime() - next.getTime();
            const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
            
            if (diffDays === 1) {
                currentStreak++;
            } else {
                break;
            }
        }
    } else {
        // Streak broken
        currentStreak = 0;
    }

    // 4. Update Profile
    const { error: updateError } = await supabaseAdmin
      .from('profiles')
      .update({ 
        current_streak: currentStreak,
        last_log_date: lastLogDate 
      })
      .eq('id', userId);

    if (updateError) throw updateError;

    return NextResponse.json({ 
        success: true, 
        streak: currentStreak, 
        lastLog: lastLogDate,
        historyCount: uniqueDates.length 
    });

  } catch (error: any) {
    console.error('Error recalculating streak:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
