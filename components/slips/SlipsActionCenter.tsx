'use client';

import React, { useState } from 'react';
import { Printer, CreditCard } from 'lucide-react';
import SSLCommerzPaymentSlip from './SSLCommerzPaymentSlip';
import BookingSlip from './BookingSlip';

interface SlipsActionCenterProps {
    appointment: any;
    patient: any;
    doctor: any;
    specialityName?: string;
    payment?: any;
    tranId?: string;
}

export default function SlipsActionCenter({
    appointment,
    patient,
    doctor,
    specialityName,
    payment,
    tranId
}: SlipsActionCenterProps) {
    const [activeModal, setActiveModal] = useState<'payment' | 'booking' | null>(null);

    const handlePrintElement = (elementId: string) => {
        const element = document.getElementById(elementId);
        if (!element) return;

        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            window.print();
            return;
        }

        printWindow.document.write(`
            <html>
                <head>
                    <title>Print Document | Oushodh Clinic</title>
                    <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap" rel="stylesheet" />
                    <style>
                        body { margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; background: #fff; }
                        @media print {
                            body { padding: 0; }
                            @page { margin: 8mm; size: auto; }
                        }
                    </style>
                </head>
                <body>
                    ${element.outerHTML}
                </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 350);
    };

    return (
        <div>
            {/* Action Buttons Toolbar on Confirmation Page */}
            <div className="d-flex flex-wrap gap-2 justify-content-center justify-content-sm-start">
                {/* 1. Print Booking Slip */}
                <button
                    type="button"
                    onClick={() => setActiveModal('booking')}
                    className="btn btn-primary d-inline-flex align-items-center gap-2 px-3 py-2 fw-semibold"
                    style={{ backgroundColor: '#08826F', borderColor: '#08826F' }}
                >
                    <Printer size={16} />
                    <span>Print Booking Slip</span>
                </button>

                {/* 2. SSLCommerz Payment Slip, only once a payment completed */}
                {payment?.status === 'completed' && (
                <button
                    type="button"
                    onClick={() => setActiveModal('payment')}
                    className="btn btn-outline-dark d-inline-flex align-items-center gap-2 px-3 py-2 fw-semibold"
                    style={{ borderColor: '#000000', backgroundColor: '#ffffff', color: '#000000' }}
                >
                    <CreditCard size={16} color="#eb2c2d" />
                    <span>Payment Slip (SSLCommerz)</span>
                </button>
                )}
            </div>

            {/* Modal: Interactive Viewer & Print Window */}
            {activeModal && (
                <div
                    className="modal d-block"
                    tabIndex={-1}
                    style={{
                        backgroundColor: 'rgba(0, 0, 0, 0.65)',
                        zIndex: 1060,
                        overflowY: 'auto'
                    }}
                >
                    <div
                        className="modal-dialog modal-dialog-centered"
                        style={{
                            maxWidth: '740px',
                            margin: '1.75rem auto'
                        }}
                    >
                        <div className="modal-content border-0 shadow-lg rounded-3 overflow-hidden">
                            {/* Modal Header */}
                            <div className="modal-header text-white d-flex align-items-center justify-content-between px-4 py-3" style={{ backgroundColor: '#08826F' }}>
                                <div className="d-flex align-items-center gap-2">
                                    {activeModal === 'payment' && <CreditCard size={18} />}
                                    {activeModal === 'booking' && <Printer size={18} />}
                                    <h5 className="modal-title fw-bold m-0" style={{ fontSize: '16px' }}>
                                        {activeModal === 'payment' && 'Official SSLCommerz Payment Slip'}
                                        {activeModal === 'booking' && 'Appointment Booking Token Slip'}
                                    </h5>
                                </div>

                                <div className="d-flex align-items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const targetId =
                                                activeModal === 'payment'
                                                    ? 'sslcommerz-payment-slip-sheet'
                                                    : 'appointment-booking-slip-sheet';
                                            handlePrintElement(targetId);
                                        }}
                                        className="btn btn-sm btn-light d-inline-flex align-items-center gap-1.5 fw-semibold"
                                        title="Print Document"
                                    >
                                        <Printer size={14} />
                                        <span>Print</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setActiveModal(null)}
                                        className="btn-close btn-close-white"
                                        aria-label="Close"
                                    />
                                </div>
                            </div>

                            {/* Modal Body */}
                            <div className="modal-body p-3 p-md-4 bg-light" style={{ maxHeight: 'calc(85vh - 70px)', overflowY: 'auto' }}>
                                {activeModal === 'payment' && (
                                    <SSLCommerzPaymentSlip
                                        appointment={appointment}
                                        patient={patient}
                                        doctor={doctor}
                                        specialityName={specialityName}
                                        payment={payment}
                                        tranId={tranId}
                                    />
                                )}

                                {activeModal === 'booking' && (
                                    <BookingSlip
                                        appointment={appointment}
                                        patient={patient}
                                        doctor={doctor}
                                        specialityName={specialityName}
                                        payment={payment}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

