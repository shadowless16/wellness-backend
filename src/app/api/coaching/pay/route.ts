import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';
const FRONTEND_URL = process.env.NEXT_PUBLIC_FRONTEND_URL || 'http://localhost:3000';

interface SessionPricing {
  amount: number;      // in kobo
  displayAmount: number; // in NGN
  label: string;
  duration: string;
}

const SESSION_PRICES: Record<string, SessionPricing> = {
  chat: {
    amount: 500000,      // ₦5,000 in kobo
    displayAmount: 5000,
    label: 'Chat Session',
    duration: '30 minutes'
  },
  video: {
    amount: 1000000,     // ₦10,000 in kobo
    displayAmount: 10000,
    label: 'Video Call',
    duration: '45 minutes'
  }
};

interface PaystackInitResponse {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

interface PaymentInitResult {
  authorization_url: string;
  reference: string;
  amount: number;
  session_type: string;
}

/**
 * GET /api/coaching/pay?type=chat|video
 * Returns pricing info for session types
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionType = searchParams.get('type');

    if (sessionType && SESSION_PRICES[sessionType]) {
      return NextResponse.json<ApiResponse<SessionPricing>>({
        success: true,
        data: SESSION_PRICES[sessionType]
      });
    }

    // Return all prices
    return NextResponse.json<ApiResponse<Record<string, SessionPricing>>>({
      success: true,
      data: SESSION_PRICES
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false, error: message
    }, { status: 500 });
  }
}

/**
 * POST /api/coaching/pay
 * Initializes a Paystack transaction for a coaching session.
 * 
 * Body: {
 *   coachId: string,
 *   learnerId: string,
 *   sessionType: 'chat' | 'video',
 *   startTime: string (ISO),
 *   learnerEmail: string
 * }
 */
export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      coachId: string;
      learnerId: string;
      sessionType: string;
      startTime: string;
      learnerEmail: string;
    };

    const { coachId, learnerId, sessionType, startTime, learnerEmail } = body;

    // Validate required fields
    if (!coachId || !learnerId || !sessionType || !startTime || !learnerEmail) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Missing required fields: coachId, learnerId, sessionType, startTime, learnerEmail'
      }, { status: 400 });
    }

    // Validate session type
    const pricing = SESSION_PRICES[sessionType];
    if (!pricing) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Invalid session type. Must be "chat" or "video"'
      }, { status: 400 });
    }

    // Verify coach exists and is approved
    const { data: coach, error: coachError } = await supabaseAdmin
      .from('coaches_details')
      .select('user_id, commission_rate, is_approved')
      .eq('user_id', coachId)
      .single();

    if (coachError || !coach?.is_approved) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Coach not found or not approved'
      }, { status: 404 });
    }

    // Verify learner exists
    const { data: learner, error: learnerError } = await supabaseAdmin
      .from('profiles')
      .select('id, email')
      .eq('id', learnerId)
      .single();

    if (learnerError) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'Learner not found'
      }, { status: 404 });
    }

    // Check the slot isn't already booked
    const { data: existingBooking } = await supabaseAdmin
      .from('appointments')
      .select('id')
      .eq('coach_id', coachId)
      .eq('start_time', startTime)
      .eq('status', 'confirmed')
      .maybeSingle();

    if (existingBooking) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: 'This time slot is already booked'
      }, { status: 409 });
    }

    // Generate unique reference
    const reference = `COACH_${sessionType.toUpperCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    // Initialize Paystack transaction
    const paystackResponse = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: learnerEmail,
        amount: pricing.amount,
        reference,
        callback_url: `${FRONTEND_URL}/coaching/callback?reference=${reference}`,
        metadata: {
          payment_type: 'coaching_session',
          coach_id: coachId,
          learner_id: learnerId,
          session_type: sessionType,
          start_time: startTime,
          commission_rate: coach.commission_rate || 0.80,
          custom_fields: [
            {
              display_name: 'Session Type',
              variable_name: 'session_type',
              value: pricing.label
            },
            {
              display_name: 'Duration',
              variable_name: 'duration',
              value: pricing.duration
            }
          ]
        }
      })
    });

    const paystackData = await paystackResponse.json() as PaystackInitResponse;

    if (!paystackData.status) {
      return NextResponse.json<ApiResponse<null>>({
        success: false,
        error: `Payment initialization failed: ${paystackData.message}`
      }, { status: 502 });
    }

    return NextResponse.json<ApiResponse<PaymentInitResult>>({
      success: true,
      data: {
        authorization_url: paystackData.data.authorization_url,
        reference: paystackData.data.reference,
        amount: pricing.displayAmount,
        session_type: sessionType
      }
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>({
      success: false,
      error: message
    }, { status: 500 });
  }
}
