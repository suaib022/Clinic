import React from 'react';
import { loadSlip } from '@/lib/slipData';
import SlipUnavailable from '@/components/slips/SlipUnavailable';
import BookingSlip from '@/components/slips/BookingSlip';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import PrintButton from '@/components/PrintButton';

export const metadata = {
    title: 'Appointment Booking Slip | Oushodh Clinic',
    description: 'Official Hospital Queue Serial Token and Booking Pass'
};

export default async function BookingSlipPage({
    searchParams
}: {
    searchParams: Promise<{ appointment_id?: string }>;
}) {
    const params = await searchParams;
    const data = await loadSlip(params.appointment_id);
    if (!data) return <SlipUnavailable />;
    const { back, appointment, patient, doctor, specialityName, payment } = data;

    return (
        <div style={{ backgroundColor: '#f1f5f9', minHeight: '100vh', padding: '24px 12px' }}>
            <style>{`
                @media print {
                    body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; }
                    .no-print { display: none !important; }
                    #appointment-booking-slip-sheet { box-shadow: none !important; border: 1px solid #000 !important; }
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
                    <PrintButton label="Print Booking Slip" />
                </div>
            </div>

            {/* Booking Slip */}
            <BookingSlip
                appointment={appointment}
                patient={patient}
                doctor={doctor}
                specialityName={specialityName}
                payment={payment}
            />
        </div>
    );
}

