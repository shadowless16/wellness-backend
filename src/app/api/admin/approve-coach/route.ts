import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse, CoachDetails, PendingCoachApplication } from '@/types';

/**
 * POST /api/admin/approve-coach
 * Approve a coach application (admin only)
 * Requires admin permissions: can_approve_coaches = true
 */
export async function POST(request: Request) {
  try {
    const { 
      adminUserId, 
      coachUserId, 
      approve = true 
    } = await request.json();

    if (!adminUserId || !coachUserId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Missing required fields: adminUserId, coachUserId' 
      }, { status: 400 });
    }

    // Verify admin has approval permissions
    const { data: adminPermissions, error: permError } = await supabaseAdmin
      .from('admin_permissions')
      .select('can_approve_coaches')
      .eq('user_id', adminUserId)
      .single();

    if (permError || !adminPermissions?.can_approve_coaches) {
      return NextResponse.json({ 
        success: false, 
        error: 'Insufficient permissions to approve coaches' 
      }, { status: 403 });
    }

    // Check if coach exists
    const { data: existingCoach, error: coachError } = await supabaseAdmin
      .from('coaches_details')
      .select('user_id, is_approved')
      .eq('user_id', coachUserId)
      .single();

    if (coachError) {
      return NextResponse.json({ 
        success: false, 
        error: 'Coach not found' 
      }, { status: 404 });
    }

    if (existingCoach.is_approved === approve) {
      return NextResponse.json({ 
        success: false, 
        error: `Coach is already ${approve ? 'approved' : 'not approved'}` 
      }, { status: 400 });
    }

    // Update coach approval status
    const { data: updatedCoach, error: updateError } = await supabaseAdmin
      .from('coaches_details')
      .update({ 
        is_approved: approve,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', coachUserId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ 
        success: false, 
        error: updateError.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<CoachDetails>>({
      success: true,
      data: updatedCoach as CoachDetails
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
 * GET /api/admin/approve-coach?adminUserId=xxx
 * Get pending coach applications (admin only)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const adminUserId = searchParams.get('adminUserId');

    if (!adminUserId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Admin user ID is required' 
      }, { status: 400 });
    }

    // Verify admin has approval permissions
    const { data: adminPermissions, error: permError } = await supabaseAdmin
      .from('admin_permissions')
      .select('can_approve_coaches')
      .eq('user_id', adminUserId)
      .single();

    if (permError || !adminPermissions?.can_approve_coaches) {
      return NextResponse.json({ 
        success: false, 
        error: 'Insufficient permissions to view coach applications' 
      }, { status: 403 });
    }

    // Get pending coach applications
    const { data, error } = await supabaseAdmin
      .from('coaches_details')
      .select(`
        *,
        profiles!inner (
          id,
          full_name,
          email,
          avatar_url,
          created_at
        )
      `)
      .eq('is_approved', false)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json<ApiResponse<PendingCoachApplication[]>>({
      success: true,
      data: data || []
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ 
      success: false, 
      error: message 
    }, { status: 500 });
  }
}