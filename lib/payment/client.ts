/** Sends the browser to SSLCommerz. Returns a message only when it could not. */
export async function startPayment(appointmentId: string): Promise<string | null> {
    try {
        const res = await fetch('/api/payment/initiate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appointment_id: appointmentId }),
        });
        const data = await res.json();
        if (res.ok && data.gatewayUrl) {
            window.location.href = data.gatewayUrl;
            return null;
        }
        return data.error || 'Could not connect to the payment page.';
    } catch {
        return 'Could not connect to the payment page.';
    }
}
