import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, Profile } from '@/types';

/**
 * POST /api/auth/onboarding
 * Called after a user signs up/logs in to ensure their profile exists 
 * and handles corporate auto-linking.
 */
export async function POST(request: Request) {
  try {
    const { userId, email, fullName, role = 'learner' } = await request.json();

    if (!userId || !email) {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // 1. Check if profile already exists
    const { data: existingProfile, error: fetchError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') {
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: fetchError.message },
        { status: 500 }
      );
    }

    if (existingProfile) {
      // Update existing profile to mark as verified if not already
      if (!existingProfile.is_verified || !existingProfile.is_email_verified) {
        const { data: updatedProfile } = await supabaseAdmin
          .from('profiles')
          .update({
            is_email_verified: true,
            is_verified: true,
            updated_at: new Date().toISOString()
          })
          .eq('id', userId)
          .select()
          .single();
        
        if (updatedProfile) {
          return NextResponse.json<ApiResponse<Profile>>(
            { success: true, data: updatedProfile as Profile }
          );
        }
      }
      
      return NextResponse.json<ApiResponse<Profile>>(
        { success: true, data: existingProfile as Profile }
      );
    }

    // 2. New User Onboarding
    console.log(`[Onboarding] Starting for user: ${userId} (${email})`);

    // Check if user has a corporate email (auto-link to organization)
    const emailDomain = email.split('@')[1];
    let orgId: string | null = null;

    if (emailDomain) {
      const { data: org } = await supabaseAdmin
        .from('organizations')
        .select('id')
        .eq('domain_slug', emailDomain.split('.')[0])
        .single();
      
      if (org) {
        orgId = org.id;
        console.log(`[Onboarding] Found matching organization: ${orgId}`);
      }
    }

    // 3. Create Profile (INSERT only, don't upsert to avoid email conflicts)
    const { data: newProfile, error: createError } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: userId,
        email,
        full_name: fullName || 'New User',
        role: role as 'learner' | 'coach',
        is_email_verified: true, // Skip email verification for now
        is_verified: true, // Auto-verify users
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (createError) {
      console.error('[Onboarding] Profile save error:', createError);
      
      // If it's a duplicate email error, try to find the existing profile
      if (createError.code === '23505' && createError.message.includes('email')) {
        const { data: existingByEmail } = await supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('email', email)
          .single();
        
        if (existingByEmail) {
          console.log('[Onboarding] Found existing profile by email, marking as verified');
          
          // Update to mark as verified
          const { data: verifiedProfile } = await supabaseAdmin
            .from('profiles')
            .update({
              is_email_verified: true,
              is_verified: true,
              updated_at: new Date().toISOString()
            })
            .eq('email', email)
            .select()
            .single();
          
          return NextResponse.json<ApiResponse<Profile>>(
            { success: true, data: (verifiedProfile || existingByEmail) as Profile }
          );
        }
      }
      
      return NextResponse.json<ApiResponse<null>>(
        { success: false, error: `Database error: ${createError.message}` },
        { status: 500 }
      );
    }

    // 4. Link to Organization if found
    if (orgId) {
      const { error: linkError } = await supabaseAdmin.from('org_members').upsert([
        {
          org_id: orgId,
          user_id: userId,
        },
      ]);
      if (linkError) {
        console.warn('[Onboarding] Org link error:', linkError.message);
      } else {
        console.log('[Onboarding] Linked user to organization');
      }
    }

    console.log('[Onboarding] Completed successfully');
    return NextResponse.json<ApiResponse<Profile>>(
      { success: true, data: newProfile as Profile },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Onboarding] Unexpected error:', message);
    return NextResponse.json<ApiResponse<null>>(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
