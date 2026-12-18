import React from 'react';
import Link from 'next/link';
import { AlertCircle, RefreshCw, Calendar, ArrowLeft } from 'lucide-react';
import NewLoginNotice from '@/components/payment/NewLoginNotice';
import RetryPaymentButton from '@/components/payment/RetryPaymentButton';

export const metadata = {
    title: 'Payment Incomplete | Oushodh Clinic',
    description: 'Appointment payment status'
};

export default async function PaymentFailedPage({
    searchParams
}: {
    searchParams: Promise<{ appointment_id?: string; tran_id?: string; error?: string; verify?: string }>;
}) {
    const params = await searchParams;
    const appointmentId = params.appointment_id;
    const tranId = params.tran_id;
    const unconfirmed = params.verify === '1';
    const errorMsg = params.error || 'The payment process was not completed.';

    return (
        <main className="min-vh-100 py-5" style={{ backgroundColor: '#f8fafc' }}>
            <div className="container" style={{ maxWidth: '640px' }}>
                <div className="card border-0 shadow-sm rounded-3 overflow-hidden text-center">
                    <div className="p-4 p-md-5 bg-danger bg-opacity-10 text-danger border-bottom border-danger-subtle">
                        <div className="d-inline-flex p-3 rounded-circle bg-white text-danger mb-3 shadow-sm">
                            <AlertCircle size={48} />
                        </div>
                        <h2 className="fw-bold mb-2">Payment Incomplete</h2>
                        <p className="lead mb-0 text-muted fs-6">
                            {errorMsg}
                        </p>
                    </div>

                    <div className="card-body p-4 p-md-5">
                        <NewLoginNotice />
                        <div className="alert alert-warning text-start rounded-3 mb-4 small">
                            <p className="fw-semibold mb-1">
                                <i className="bi bi-info-circle me-1"></i>What happens to my appointment?
                            </p>
                            <p className="mb-0 text-secondary">
                                {unconfirmed
                                    ? 'If money was taken from your account, do not pay again. Check My Appointments in a few minutes, or show the reference below at the clinic counter.'
                                    : 'Your appointment is still booked as Unpaid. You can try the payment again, or pay at the clinic counter.'}
                            </p>
                            {tranId && (
                                <p className="mb-0 mt-2 font-monospace text-muted small">
                                    Reference Trx: {tranId}
                                </p>
                            )}
                        </div>

                        <div className="d-flex flex-column flex-sm-row flex-wrap justify-content-center gap-2">
                            {appointmentId && !unconfirmed && <RetryPaymentButton appointmentId={appointmentId} />}
                            {appointmentId || unconfirmed ? (
                                <Link
                                    href={`/patient/appointments`}
                                    className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2"
                                    style={{ backgroundColor: '#08826F', borderColor: '#08826F' }}
                                >
                                    <RefreshCw size={16} />
                                    <span>My Appointments</span>
                                </Link>
                            ) : (
                                <Link
                                    href="/appointment"
                                    className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2"
                                    style={{ backgroundColor: '#08826F', borderColor: '#08826F' }}
                                >
                                    <Calendar size={16} />
                                    <span>Book Appointment Again</span>
                                </Link>
                            )}
                            <Link
                                href="/"
                                className="btn btn-outline-secondary d-inline-flex align-items-center justify-content-center gap-2 px-4 py-2"
                            >
                                <ArrowLeft size={16} />
                                <span>Back to Home</span>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
