import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ApiResponse } from '@/types';

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';

interface PaystackEventData {
  customer: { email: string };
  amount: number;
  reference: string;
  currency: string;
  metadata: {
    user_id?: string;
    plan_id?: string;
    payment_type?: string;
    coach_id?: string;
    learner_id?: string;
    session_type?: string;
    start_time?: string;
    commission_rate?: number;
  };
}

interface PaystackEvent {
  event: string;
  data: PaystackEventData;
}

import { handleCoachingSessionSuccess } from '@/lib/coaching/booking-service';

/**
 * Handle coaching session payment
 * Refactored to use shared booking service
 */
async function handleCoachingSessionPayment(data: PaystackEventData) {
  const {
    coach_id,
    learner_id,
    session_type,
    start_time,
    commission_rate
  } = data.metadata;

  if (!coach_id || !learner_id || !start_time || !session_type) {
    console.error('Missing coaching session metadata', data.metadata);
    return;
  }

  try {
    await handleCoachingSessionSuccess(
      { 
        coach_id, 
        learner_id, 
        session_type, 
        start_time, 
        commission_rate: commission_rate as number 
      },
      data.amount,
      data.reference,
      data.currency
    );
  } catch (err) {
    console.error('Error handling coaching session payment in webhook:', err);
  }
}

/**
 * Handle subscription payment
 * Creates/updates subscription and records transaction
 */
async function handleSubscriptionPayment(data: PaystackEventData) {
  const userId = data.metadata.user_id;
  if (!userId) {
    console.error('No userId in payment metadata');
    return;
  }

  // Record Transaction
  await supabaseAdmin.from('transactions').insert({
    user_id: userId,
    amount: data.amount / 100,
    currency: data.currency,
    reference: data.reference,
    status: 'success',
  });

  // Create/Update Subscription
  await supabaseAdmin.from('subscriptions').upsert({
    user_id: userId,
    plan_id: data.metadata.plan_id || 'individual_monthly',
    status: 'active',
    current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  }, { onConflict: 'user_id' });

  console.log(`✅ Subscription payment successful for user ${userId}`);
}

/**
 * POST /api/webhooks/paystack
 * Handles events from Paystack — both subscription and coaching session payments.
 */
export async function POST(request: Request) {
  try {
    const body = await request.text();

    // Verify Signature (Security)
    const signature = request.headers.get('x-paystack-signature');
    if (PAYSTACK_SECRET_KEY && signature) {
      const hash = crypto.createHmac('sha512', PAYSTACK_SECRET_KEY).update(body).digest('hex');
      if (hash !== signature) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const event = JSON.parse(body) as PaystackEvent;

    switch (event.event) {
      case 'charge.success': {
        const paymentType = event.data.metadata?.payment_type;

        if (paymentType === 'coaching_session') {
          await handleCoachingSessionPayment(event.data);
        } else {
          await handleSubscriptionPayment(event.data);
        }
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.event}`);
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json<ApiResponse<null>>(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
