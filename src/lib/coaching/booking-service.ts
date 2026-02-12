
import { supabaseAdmin } from '../supabase/admin';

interface BookingMetadata {
  coach_id: string;
  learner_id: string;
  session_type: string;
  start_time: string;
  commission_rate?: number;
}

/**
 * Shared logic to handle a successful coaching session payment.
 * Creates the appointment, chat room, records transaction, and credits coach.
 */
export async function handleCoachingSessionSuccess(metadata: BookingMetadata, amountKobo: number, reference: string, currency: string = 'NGN') {
  const {
    coach_id,
    learner_id,
    session_type,
    start_time,
    commission_rate = 0.80
  } = metadata;

  console.log(`🚀 Processing successful booking: ${reference}`);

  // 1. Check if appointment already exists for this reference (to avoid double creation)
  // We'll use the 'transactions' table to track processed references
  const { data: existingTx } = await supabaseAdmin
    .from('transactions')
    .select('id')
    .eq('reference', reference)
    .maybeSingle();

  if (existingTx) {
    console.log(`⚠️ Transaction ${reference} already processed. Skipping.`);
    return { success: true, already_processed: true };
  }

  const amountNGN = amountKobo / 100;
  const coachEarning = Math.round(amountNGN * commission_rate * 100) / 100;

  // Generate meet link for video sessions
  const meetLink = session_type === 'video'
    ? `https://winbox-wellness.com/video/${Math.random().toString(36).substring(2, 10)}`
    : undefined;

  // 2. Create Appointment
  const { data: appointment, error: appointmentError } = await supabaseAdmin
    .from('appointments')
    .insert({
      coach_id,
      learner_id,
      start_time,
      status: 'confirmed',
      session_type,
      meet_link: meetLink
    })
    .select()
    .single();

  if (appointmentError) {
    console.error('Failed to create appointment:', appointmentError.message);
    throw new Error(`Appointment creation failed: ${appointmentError.message}`);
  }

  console.log(`📅 Appointment created: ${appointment.id}`);

  // 3. Create or find existing Chat Room
  const { data: existingRoom } = await supabaseAdmin
    .from('chat_rooms')
    .select('id')
    .contains('participant_ids', [coach_id, learner_id])
    .maybeSingle();

  if (!existingRoom) {
    await supabaseAdmin
      .from('chat_rooms')
      .insert({
        participant_ids: [coach_id, learner_id],
        type: 'coaching',
        last_message_at: new Date().toISOString()
      });
    console.log('💬 Chat room created');
  }

  // 4. Record Transaction
  await supabaseAdmin.from('transactions').insert({
    user_id: learner_id,
    amount: amountNGN,
    currency,
    reference,
    status: 'success',
  });

  // 5. Credit coach earnings
  const { data: coachDetails } = await supabaseAdmin
    .from('coaches_details')
    .select('total_earnings')
    .eq('user_id', coach_id)
    .single();

  const currentEarnings = Number(coachDetails?.total_earnings || 0);

  await supabaseAdmin
    .from('coaches_details')
    .update({
      total_earnings: currentEarnings + coachEarning,
      updated_at: new Date().toISOString()
    })
    .eq('user_id', coach_id);

  console.log(`✅ coaching payment complete. Coach earned ₦${coachEarning}`);
  return { success: true, appointment };
}
