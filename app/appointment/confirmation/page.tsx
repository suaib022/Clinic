import React from 'react';
import Link from 'next/link';
import { loadReceipt, loadSlip } from '@/lib/slipData';
import NewLoginNotice from '@/components/payment/NewLoginNotice';
import SlipUnavailable from '@/components/slips/SlipUnavailable';
import SlipsActionCenter from '@/components/slips/SlipsActionCenter';
import { CheckCircle2, Calendar, Clock, User, Stethoscope, CreditCard, ArrowRight, Home } from 'lucide-react';
import { formatDate, formatTime } from '@/lib/format';

export const metadata = {
    title: 'Appointment Confirmation | Oushodh Clinic',
    description: 'Appointment booking confirmation and payment receipt'
};

export default async function ConfirmationPage({
    searchParams
}: {
    searchParams: Promise<{ appointment_id?: string; tran_id?: string }>;
}) {
    const params = await searchParams;
    const tranId = params.tran_id;
    const data = await loadSlip(params.appointment_id, tranId);
    if (!data) {
        const receipt = await loadReceipt(params.appointment_id, tranId);
        if (!receipt) return <SlipUnavailable title="Sign in to see your booking" />;
        return (
            <main className="container py-5 text-center" style={{ maxWidth: 560 }}>
                <CheckCircle2 size={56} className="text-success mb-3" />
                <h2 className="fw-bold">Payment received</h2>
                <p className="display-5 fw-bold mb-1" style={{ color: '#08826F' }}>#{receipt.appointment.serial_no}</p>
                <p className="text-muted">Your queue serial number</p>
                <p className="mb-1">{receipt.doctorName}</p>
                <p className="mb-1">{formatDate(receipt.appointment.appointment_date)}, {formatTime(receipt.appointment.start_time)}</p>
                <p className="mb-1">Paid: BDT {receipt.amount}</p>
                <p className="small text-muted font-monospace">Trx: {receipt.tranId}</p>
                <NewLoginNotice />
                <Link href="/login" className="btn btn-primary mt-2">Sign in for your slips</Link>
            </main>
        );
    }
    const { viewer, appointment, patient, doctor, specialityName, payment } = data;
    const paid = appointment.payment_status === 'paid';
    const amount = appointment.paid_amount || payment?.amount;

    return (
        <main className="min-vh-100 py-5" style={{ backgroundColor: '#f4f7f9' }}>
            <style>{`
                @media print {
                    body { background: white !important; }
                    .no-print { display: none !important; }
                    .print-card { box-shadow: none !important; border: 1px solid #ccc !important; }
                }
            `}</style>
            
            <div className="container" style={{ maxWidth: '820px' }}>
                {/* Status Hero Card */}
                <div className="card border-0 shadow-sm rounded-3 overflow-hidden print-card mb-4">
                    <div className="p-4 p-md-5 text-center text-white" style={{ backgroundColor: '#08826F' }}>
                        <div className="d-inline-flex p-3 rounded-circle bg-white text-success mb-3 shadow-sm">
                            <CheckCircle2 size={48} color="#08826F" />
                        </div>
                        <h2 className="fw-bold mb-2">{paid ? 'Appointment Confirmed & Paid' : 'Appointment Booked'}</h2>
                        <p className="lead mb-0 text-white-50 fs-6">
                            {paid ? 'Your payment has been received and consultation slot is successfully booked.' : 'Your consultation slot is booked. Payment is still due.'}
                        </p>
                    </div>

                    <div className="card-body p-4 p-md-5">
                        <NewLoginNotice />
                        {/* Token Serial Display */}
                        <div className="bg-light p-4 rounded-3 border text-center mb-4">
                            <span className="text-muted text-uppercase fw-semibold small tracking-wide d-block mb-1">
                                Your Queue Serial Number
                            </span>
                            <span className="display-4 fw-bold" style={{ color: '#08826F' }}>
                                #{appointment?.serial_no || '-'}
                            </span>
                            <p className="text-muted small mt-2 mb-0">
                                Please arrive at least 15 minutes before your scheduled appointment time.
                            </p>
                        </div>

                        {/* Details Grid */}
                        <div className="row g-4 mb-4">
                            {/* Doctor Column */}
                            <div className="col-md-6">
                                <div className="border p-3 rounded-3 h-100 bg-white">
                                    <div className="d-flex align-items-center gap-2 mb-2 text-muted small fw-semibold">
                                        <Stethoscope size={16} color="#08826F" />
                                        <span>DOCTOR & SPECIALITY</span>
                                    </div>
                                    <h5 className="fw-bold text-dark mb-1">{doctor?.full_name || 'Consulting Doctor'}</h5>
                                    <p className="text-muted small mb-0">{specialityName || 'General Consultation'}</p>
                                </div>
                            </div>

                            {/* Schedule Column */}
                            <div className="col-md-6">
                                <div className="border p-3 rounded-3 h-100 bg-white">
                                    <div className="d-flex align-items-center gap-2 mb-2 text-muted small fw-semibold">
                                        <Calendar size={16} color="#08826F" />
                                        <span>DATE & TIME</span>
                                    </div>
                                    <h5 className="fw-bold text-dark mb-1">
                                        {appointment?.appointment_date ? formatDate(appointment.appointment_date) : '-'}
                                    </h5>
                                    <p className="text-muted small mb-0 d-flex align-items-center gap-1">
                                        <Clock size={14} />
                                        <span>Slot: {appointment?.start_time ? formatTime(appointment.start_time) : '-'}</span>
                                    </p>
                                </div>
                            </div>

                            {/* Patient Column */}
                            <div className="col-md-6">
                                <div className="border p-3 rounded-3 h-100 bg-white">
                                    <div className="d-flex align-items-center gap-2 mb-2 text-muted small fw-semibold">
                                        <User size={16} color="#08826F" />
                                        <span>PATIENT INFORMATION</span>
                                    </div>
                                    <h6 className="fw-bold text-dark mb-1">{patient?.full_name || 'Patient'}</h6>
                                    <div className="text-muted small">
                                        <div>UHID: <strong className="text-dark">{patient?.uhid || '-'}</strong></div>
                                        <div>Contact: {patient?.mobile_no || '-'}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Payment Receipt Column */}
                            <div className="col-md-6">
                                <div className="border p-3 rounded-3 h-100 bg-white">
                                    <div className="d-flex align-items-center gap-2 mb-2 text-muted small fw-semibold">
                                        <CreditCard size={16} color="#08826F" />
                                        <span>PAYMENT RECEIPT</span>
                                    </div>
                                    <div className="d-flex justify-content-between align-items-center mb-1">
                                        <span className="text-muted small">Amount Paid:</span>
                                        <span className="fw-bold text-success fs-6">
                                            {paid && amount ? `BDT ${amount}` : '-'}
                                        </span>
                                    </div>
                                    <div className="d-flex justify-content-between align-items-center mb-1 text-muted small">
                                        <span>Payment Status:</span>
                                        <span className={`badge py-1 px-2 ${paid ? 'bg-success' : 'bg-warning text-dark'}`}>{paid ? 'PAID' : 'UNPAID'}</span>
                                    </div>
                                    <div className="d-flex justify-content-between align-items-center text-muted small">
                                        <span>Method:</span>
                                        <span className="fw-semibold text-dark">
                                            {payment?.card_brand || payment?.card_type || '-'}
                                        </span>
                                    </div>
                                    {payment?.tran_id && (
                                        <div className="d-flex justify-content-between align-items-center text-muted small mt-1">
                                            <span>Trx ID:</span>
                                            <span className="font-monospace small">{payment.tran_id}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Slip Actions: Booking Slip & Payment Slip */}
                        <div className="no-print pt-3 border-top d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
                            <SlipsActionCenter
                                appointment={appointment}
                                patient={patient}
                                doctor={doctor}
                                specialityName={specialityName}
                                payment={payment}
                                tranId={tranId}
                            />
                            <div className="d-flex gap-2 justify-content-center justify-content-sm-start">
                                <Link href={viewer === 'admin' ? '/admin/billing' : '/patient/appointments'} className="btn btn-outline-primary d-inline-flex align-items-center gap-1">
                                    <ArrowRight size={16} />
                                    <span>{viewer === 'admin' ? 'Billing' : 'My Appointments'}</span>
                                </Link>
                                <Link href="/" className="btn btn-success d-inline-flex align-items-center gap-1 text-white" style={{ backgroundColor: '#08826F', borderColor: '#08826F' }}>
                                    <Home size={16} />
                                    <span>Home</span>
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
