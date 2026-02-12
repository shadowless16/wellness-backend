import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, CoachDetails } from '@/types';

/**
 * POST /api/coach/apply
 * Submit coach application with bio, specialties, and verification documents
 */
export async function POST(request: Request) {
  try {
    const { 
      userId, 
      bio, 
      specialties, 
      verificationDocs, 
      calendlyLink 
    } = await request.json();

    if (!userId || !bio || !specialties || !Array.isArray(specialties)) {
      return NextResponse.json({ 
        success: false, 
        error: 'Missing required fields: userId, bio, specialties' 
      }, { status: 400 });
    }

    // Check if user already has coach details
    const { data: existing } = await supabaseAdmin
      .from('coaches_details')
      .select('user_id')
      .eq('user_id', userId)
      .single();

    if (existing) {
      return NextResponse.json({ 
        success: false, 
        error: 'Coach application already exists' 
      }, { status: 409 });
    }

    // Verify user exists in profiles table
    const { data: userProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role')
      .eq('id', userId)
      .single();

    if (profileError) {
      return NextResponse.json({ 
        success: false, 
        error: `User profile not found: ${profileError.message}` 
      }, { status: 404 });
    }

    // Update user role to coach if not already
    if (userProfile.role !== 'coach') {
      const { error: updateError } = await supabaseAdmin
        .from('profiles')
        .update({ 
          role: 'coach',
          updated_at: new Date().toISOString()
        })
        .eq('id', userId);

      if (updateError) {
        return NextResponse.json({ 
          success: false, 
          error: `Failed to update profile role: ${updateError.message}` 
        }, { status: 500 });
      }
    }

    // Create coach details
    const { data: coachDetails, error } = await supabaseAdmin
      .from('coaches_details')
      .insert([{
        user_id: userId,
        bio,
        specialties,
        verification_docs: verificationDocs || [],
        calendly_link: calendlyLink,
        is_approved: false, // Requires admin approval
        commission_rate: 0.80 // Default 80% commission
      }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<CoachDetails>>({
      success: true,
      data: coachDetails as CoachDetails
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}