import React from 'react';
import { loadSlip } from '@/lib/slipData';
import SlipUnavailable from '@/components/slips/SlipUnavailable';
import SSLCommerzPaymentSlip from '@/components/slips/SSLCommerzPaymentSlip';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import PrintButton from '@/components/PrintButton';

export const metadata = {
    title: 'SSLCommerz Payment Receipt | Oushodh Clinic',
    description: 'Official SSLCommerz Payment Advice & Transaction Slip'
};

export default async function PaymentSlipPage({
    searchParams
}: {
    searchParams: Promise<{ appointment_id?: string; tran_id?: string }>;
}) {
    const params = await searchParams;
    const data = await loadSlip(params.appointment_id, params.tran_id);
    if (!data || data.payment?.status !== 'completed') return <SlipUnavailable />;
    const { back, appointment, patient, doctor, specialityName, payment } = data;

    return (
        <div style={{ backgroundColor: '#f1f5f9', minHeight: '100vh', padding: '24px 12px' }}>
            <style>{`
                @media print {
                    body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; }
                    .no-print { display: none !important; }
                    #sslcommerz-payment-slip-sheet { box-shadow: none !important; border: 1px solid #000 !important; }
                    @page { size: auto; margin: 10mm; }
                }
            `}</style>

            {/* Action Bar */}
            <div className="no-print mx-auto mb-4 d-flex justify-content-between align-items-center" style={{ maxWidth: '680px' }}>
                <Link href={back.href} className="btn btn-outline-secondary d-inline-flex align-items-center gap-1.5">
                    <ArrowLeft size={16} />
                    <span>{back.label}</span>
                </Link>

                <div className="d-flex gap-2">
                    <PrintButton label="Print Payment Receipt" />
                </div>
            </div>

            {/* SSLCommerz Slip */}
            <SSLCommerzPaymentSlip
                appointment={appointment}
                patient={patient}
                doctor={doctor}
                specialityName={specialityName}
                payment={payment}
                tranId={payment?.tran_id}
            />
        </div>
    );
}

