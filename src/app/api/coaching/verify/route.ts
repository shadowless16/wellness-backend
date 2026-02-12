
import { NextResponse } from 'next/server';
import { ApiResponse } from '@/types';
import { handleCoachingSessionSuccess } from '@/lib/coaching/booking-service';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';

/**
 * GET /api/coaching/verify?reference=xxx
 * Verifies a Paystack transaction and creates the booking if successful.
 * This is a backup for when the webhook cannot reach the server (like localhost).
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const reference = searchParams.get('reference');

    if (!reference) {
      return NextResponse.json({ success: false, error: 'Reference is required' }, { status: 400 });
    }

    console.log(`🔍 Verifying payment reference: ${reference}`);

    // Call Paystack to verify the transaction
    const paystackRes = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: {
        'Authorization': `Bearer ${PAYSTACK_SECRET_KEY}`,
      }
    });

    const paystackData = await paystackRes.json();

    if (!paystackData.status || paystackData.data.status !== 'success') {
      return NextResponse.json({ 
        success: false, 
        error: paystackData.message || 'Payment verification failed' 
      }, { status: 400 });
    }

    const { data } = paystackData;
    const metadata = data.metadata;

    // Check if this is a coaching session payment
    if (metadata.payment_type !== 'coaching_session') {
      return NextResponse.json({ 
        success: false, 
        error: 'Invalid payment type for coaching verification' 
      }, { status: 400 });
    }

    // Process the successful booking (shared logic)
    const result = await handleCoachingSessionSuccess(
      {
        coach_id: metadata.coach_id,
        learner_id: metadata.learner_id,
        session_type: metadata.session_type,
        start_time: metadata.start_time,
        commission_rate: metadata.commission_rate
      },
      data.amount,
      reference,
      data.currency
    );

    return NextResponse.json<ApiResponse<any>>({
      success: true,
      data: {
        status: 'success',
        appointment: result.appointment || null,
        already_processed: result.already_processed || false
      }
    });

  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Verification error:', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
