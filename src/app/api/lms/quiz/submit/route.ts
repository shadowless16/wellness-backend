import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, QuizSubmission } from '@/types';

/**
 * POST /api/lms/quiz/submit
 * Grades a quiz submission and saves the score.
 */
export async function POST(request: Request) {
  try {
    const { userId, lessonId, answers } = await request.json();

    if (!userId || !lessonId || !answers) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // 1. Grading Logic (Mock)
    // In a real app, you'd fetch the correct answers from a 'quiz_questions' table.
    const totalQuestions = Object.keys(answers).length;
    const mockScore = Math.floor(Math.random() * 100); // Random score for MVP

    // 2. Save Submission
    const { data: submission, error } = await supabaseAdmin
      .from('quiz_submissions')
      .insert([
        {
          user_id: userId,
          lesson_id: lessonId,
          score: mockScore,
          answers,
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    // 3. Update Progress (LMS)
    // We update the 'progress' table to mark this lesson as completed.
    const { data: enrollment } = await supabaseAdmin
        .from('enrollments')
        .select('id')
        .eq('user_id', userId)
        .single();
    
    if (enrollment) {
        await supabaseAdmin
            .from('progress')
            .upsert({
                enrollment_id: enrollment.id,
                lesson_id: lessonId,
                is_completed: true,
                updated_at: new Date().toISOString()
            }, { onConflict: 'enrollment_id,lesson_id' });
    }

    return NextResponse.json<ApiResponse<QuizSubmission>>({
      success: true,
      data: submission as QuizSubmission
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
