import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, MoodLog, Profile } from '@/types';

/**
 * POST /api/wellness/log
 * Logs a single mood entry and updates the user's streak/badges.
 */
export async function POST(request: Request) {
  try {
    const { userId, moodScore, feelings, note, loggedAt } = await request.json();

    if (!userId || moodScore === undefined) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'User ID and Mood Score are required' },
        { status: 400 }
      );
    }

    if (moodScore < 1 || moodScore > 10) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Mood score must be between 1 and 10' },
        { status: 400 }
      );
    }

    const logDateStr = loggedAt || new Date().toISOString();
    const logDate = new Date(logDateStr);
    
    // 1. Fetch User Profile for Streak Logic
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (profileError || !profile) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'User profile not found' },
        { status: 404 }
      );
    }

    const typedProfile = profile as Profile;
    let newStreak = typedProfile.current_streak || 0;
    const lastLogDate = typedProfile.last_log_date ? new Date(typedProfile.last_log_date) : null;

    // 2. Calculate Streak
    // 2. Calculate Streak
    if (lastLogDate && !isNaN(lastLogDate.getTime())) {
      // Normalize dates to midnight to compare calendar days, ignoring time
      const current = new Date(logDate);
      if (isNaN(current.getTime())) {
        return NextResponse.json({ success: false, error: 'Invalid log date' }, { status: 400 });
      }
      current.setHours(0, 0, 0, 0);
      
      const last = new Date(lastLogDate);
      last.setHours(0, 0, 0, 0);
      
      const diffTime = current.getTime() - last.getTime();
      const diffInDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
      
      console.log('Streak Calc:', { current: current.toISOString(), last: last.toISOString(), diffInDays, oldStreak: newStreak });

      if (diffInDays === 1) {
        // Success: Logged yesterday (or consecutive calendar day)
        newStreak += 1;
      } else if (diffInDays > 1) {
        // Gap: Missed a day or more
        newStreak = 1;
      } else if (diffInDays === 0) {
        // Duplicate: Logged today already
        // Ensure streak is at least 1 (in case it was 0 or reset incorrectly)
        newStreak = Math.max(newStreak, 1);
      } else {
        // Logging for the past? We'll just keep the current streak.
        // But if it's the same day in local time, ensure at least 1.
         if (diffInDays === 0) newStreak = Math.max(newStreak, 1);
      }
    } else {
      // First log ever OR invalid last log date
      console.log('First log or invalid last date, resetting streak to 1');
      newStreak = 1;
    }

    // 3. Save Mood Log
    const { data: log, error: logError } = await supabaseAdmin
      .from('mood_logs')
      .insert([
        {
          user_id: userId,
          mood_score: moodScore,
          feelings: feelings || [],
          note: note || null,
          logged_at: logDateStr,
        },
      ])
      .select()
      .single();

    if (logError) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: logError.message },
        { status: 500 }
      );
    }

    // 4. Update Profile Streak and last_log_date
    await supabaseAdmin
      .from('profiles')
      .update({
        current_streak: newStreak,
        last_log_date: logDateStr,
      })
      .eq('id', userId);

    // 5. Check Milestones & Award Badges
    let badgeUnlocked: string | null = null;
    const milestones = [7, 30, 100];
    
    if (milestones.includes(newStreak)) {
      const badgeCode = `streak_${newStreak}`;
      
      // Get badge ID
      const { data: badge } = await supabaseAdmin
        .from('badges')
        .select('id, name')
        .eq('code', badgeCode)
        .single();
      
      if (badge) {
        // Award badge (ignore if already earned)
        const { error: badgeAwardError } = await supabaseAdmin
          .from('user_badges')
          .insert([{ user_id: userId, badge_id: badge.id }]);
        
        if (!badgeAwardError) {
          badgeUnlocked = badge.name;
        }
      }
    }

    return NextResponse.json<ApiResponse<{ log: MoodLog; streak: number; badgeUnlocked: string | null }>>(
      { 
        success: true, 
        data: { 
          log: log as MoodLog, 
          streak: newStreak, 
          badgeUnlocked 
        } 
      },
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
