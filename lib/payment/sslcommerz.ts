import { supabaseAdmin } from '@/lib/supabase/admin';

export interface InitiatePaymentParams {
    appointmentId: string;
    patientId: string;
    doctorId: string;
    amount: number;
    patientName: string;
    patientEmail?: string;
    patientPhone: string;
    patientAddress?: string;
    patientCity?: string;
    doctorName?: string;
    /** Origin the patient is using, so SSLCommerz sends them back to the same site. */
    baseUrl: string;
}

export interface InitiatePaymentResult {
    success: boolean;
    gatewayUrl?: string;
    tran_id?: string;
    sessionkey?: string;
    error?: string;
}

const STORE_ID = process.env.SSLCOMMERZ_STORE_ID || 'testbox';
const STORE_PASSWORD = process.env.SSLCOMMERZ_STORE_PASSWORD || 'qwerty';
const IS_SANDBOX = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';

const SSLCOMMERZ_API_URL = IS_SANDBOX
    ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
    : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';

const SSLCOMMERZ_VALIDATOR_URL = IS_SANDBOX
    ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
    : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';

/**
 * Initiates an SSLCommerz payment session and saves a pending record in `payments`.
 */
export async function initiatePayment(params: InitiatePaymentParams): Promise<InitiatePaymentResult> {
    try {
        // SSLCommerz allows 30 characters.
        const tran_id = `CLINIC_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
        const total_amount = Number(params.amount || 1000).toFixed(2);

        const formData = new URLSearchParams({
            store_id: STORE_ID,
            store_passwd: STORE_PASSWORD,
            total_amount: total_amount,
            currency: 'BDT',
            tran_id: tran_id,
            success_url: `${params.baseUrl}/api/payment/success`,
            fail_url: `${params.baseUrl}/api/payment/fail`,
            cancel_url: `${params.baseUrl}/api/payment/cancel`,
            ipn_url: `${params.baseUrl}/api/payment/ipn`,
            shipping_method: 'NO',
            product_name: 'Doctor Consultation Fee',
            product_category: 'Healthcare',
            product_profile: 'general',
            cus_name: params.patientName || 'Clinic Patient',
            cus_email: params.patientEmail || 'patient@clinic.local',
            cus_add1: params.patientAddress || 'Dhaka, Bangladesh',
            cus_city: params.patientCity || 'Dhaka',
            cus_postcode: '1205',
            cus_country: 'Bangladesh',
            cus_phone: params.patientPhone || '01700000000',
            value_a: params.appointmentId,
            value_b: params.patientId,
            value_c: params.doctorId,
            value_d: params.doctorName || 'Doctor'
        });

        const response = await fetch(SSLCOMMERZ_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: formData.toString()
        });

        const data = await response.json();

        if (data.status === 'SUCCESS' && data.GatewayPageURL) {
            // Insert pending payment record in Supabase
            const { error: dbError } = await supabaseAdmin.from('payments').insert({
                tran_id: tran_id,
                appointment_id: params.appointmentId,
                patient_id: params.patientId,
                doctor_id: params.doctorId,
                amount: Number(total_amount),
                currency: 'BDT',
                status: 'pending',
                gateway_session_key: data.sessionkey || null,
                gateway_response: data
            });

            // Without this record the payment could never be confirmed, so don't send the patient to pay.
            if (dbError) {
                console.error('[SSLCommerz] Error creating payments record:', dbError);
                return { success: false, error: 'Could not start the payment. Please try again.' };
            }

            return {
                success: true,
                gatewayUrl: data.GatewayPageURL,
                tran_id: tran_id,
                sessionkey: data.sessionkey
            };
        } else {
            console.error('[SSLCommerz] Initiation failed:', data);
            return {
                success: false,
                error: data.failedreason || 'Failed to initiate payment session with SSLCommerz'
            };
        }
    } catch (err: any) {
        console.error('[SSLCommerz] Initiation exception:', err);
        return {
            success: false,
            error: err?.message || 'Payment initiation error'
        };
    }
}

/**
 * Validates transaction with SSLCommerz validation API.
 */
export async function validatePayment(val_id: string): Promise<{ isValid: boolean; data: any }> {
    try {
        if (!val_id) {
            return { isValid: false, data: null };
        }

        const url = `${SSLCOMMERZ_VALIDATOR_URL}?val_id=${encodeURIComponent(val_id)}&store_id=${encodeURIComponent(STORE_ID)}&store_passwd=${encodeURIComponent(STORE_PASSWORD)}&format=json`;
        const res = await fetch(url);
        const data = await res.json();

        const isValid = data.status === 'VALID' || data.status === 'VALIDATED';
        return { isValid, data };
    } catch (err) {
        console.error('[SSLCommerz] Validator error:', err);
        return { isValid: false, data: null };
    }
}

/**
 * Marks a payment complete, only after SSLCommerz itself confirms it. The success page and the IPN
 * both call this, from the open internet: nothing in the payload is trusted except the two ids.
 */
export async function handlePaymentSuccess(payload: Record<string, any>) {
    const tran_id = payload.tran_id;
    if (!tran_id) throw new Error('Missing transaction ID in success payload');

    const { data: payment, error: findError } = await supabaseAdmin
        .from('payments')
        .select('appointment_id, doctor_id, amount, status')
        .eq('tran_id', tran_id)
        .maybeSingle();
    if (findError || !payment) throw new Error('Unknown transaction');

    const result = { appointmentId: payment.appointment_id as string, tran_id: tran_id as string };
    if (payment.status === 'refunded') return result;

    if (payment.status !== 'completed') {
        const { isValid, data } = await validatePayment(payload.val_id);
        const paid = Number(data?.currency_amount ?? data?.amount);
        if (!isValid || data.tran_id !== tran_id || (data.currency_type ?? 'BDT') !== 'BDT' || !(paid >= Number(payment.amount))) {
            throw new Error('SSLCommerz did not confirm this payment');
        }

        const { data: changed, error } = await supabaseAdmin
            .from('payments')
            .update({
                val_id: payload.val_id,
                status: 'completed',
                payment_method: data.card_brand || data.card_type || 'SSLCommerz',
                bank_tran_id: data.bank_tran_id || null,
                card_type: data.card_type || null,
                card_brand: data.card_brand || null,
                card_issuer: data.card_issuer || null,
                card_no: data.card_no || null,
                store_amount: data.store_amount ? Number(data.store_amount) : null,
                tran_date: new Date().toISOString(),
                gateway_response: data,
                error_reason: null,
                updated_at: new Date().toISOString()
            })
            .eq('tran_id', tran_id)
            .not('status', 'in', '(completed,refunded)')
            .select('tran_id');
        if (error) throw new Error('Could not save the payment');

        if (changed?.length && payment.doctor_id) {
            await supabaseAdmin.from('queue_events').insert({
                appointment_id: payment.appointment_id,
                doctor_id: payment.doctor_id,
                event_type: 'payment_completed',
                actor_role: 'system'
            });
        }
    }

    // Runs on every callback, so a failed first attempt is repaired by the next one.
    const { error: apptError } = await supabaseAdmin
        .from('appointments')
        .update({ payment_status: 'paid', paid_amount: Number(payment.amount) })
        .eq('id', payment.appointment_id)
        .neq('payment_status', 'refunded');
    if (apptError) throw new Error('Could not mark the appointment as paid');

    return result;
}

/** Records a failed or cancelled attempt. Only a pending payment can change, so a paid one is safe. */
async function closeAttempt(payload: Record<string, any>, status: 'failed' | 'cancelled', error_reason: string) {
    if (payload.tran_id) {
        await supabaseAdmin
            .from('payments')
            .update({ status, error_reason, gateway_response: payload, updated_at: new Date().toISOString() })
            .eq('tran_id', payload.tran_id)
            .eq('status', 'pending');
    }
    return { appointmentId: payload.value_a as string | undefined, tran_id: payload.tran_id as string | undefined, error: error_reason };
}

export const handlePaymentFailure = (payload: Record<string, any>) =>
    closeAttempt(payload, 'failed', payload.error || payload.failedreason || 'Payment failed or declined');

export const handlePaymentCancel = (payload: Record<string, any>) =>
    closeAttempt(payload, 'cancelled', 'Payment was cancelled');
