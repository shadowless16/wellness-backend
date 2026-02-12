import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, CoachDetails } from '@/types';

/**
 * GET /api/coach/profile?userId=xxx
 * Get current coach's profile details
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ 
        success: false, 
        error: 'User ID is required' 
      }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('coaches_details')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ 
          success: false, 
          error: 'Coach profile not found' 
        }, { status: 404 });
      }
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<CoachDetails>>({
      success: true,
      data: data as CoachDetails
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}

/**
 * PATCH /api/coach/profile
 * Update coach profile (bio, specialties, calendly link)
 * Only the coach themselves can update their profile
 */
export async function PATCH(request: Request) {
  try {
    const { 
      userId, 
      bio, 
      specialties, 
      calendlyLink,
      verificationDocs 
    } = await request.json();

    if (!userId) {
      return NextResponse.json({ 
        success: false, 
        error: 'User ID is required' 
      }, { status: 400 });
    }

    // Prepare update object with only provided fields
    const updateData: Partial<CoachDetails> = {
      updated_at: new Date().toISOString()
    };

    if (bio !== undefined) updateData.bio = bio;
    if (specialties !== undefined) updateData.specialties = specialties;
    if (calendlyLink !== undefined) updateData.calendly_link = calendlyLink;
    if (verificationDocs !== undefined) updateData.verification_docs = verificationDocs;

    const { data, error } = await supabaseAdmin
      .from('coaches_details')
      .update(updateData)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ 
          success: false, 
          error: 'Coach profile not found' 
        }, { status: 404 });
      }
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<CoachDetails>>({
      success: true,
      data: data as CoachDetails
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}