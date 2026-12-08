'use client';

import React, { useState, useTransition } from 'react';
import { submitLeaveRequest } from './actions';
import { todayDhaka, nowTimeDhaka } from '@/lib/format';
import { leaveError } from '@/lib/timeRules';

export default function LeaveForm() {
    const [requestType, setRequestType] = useState('full_day');

    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [pending, startTransition] = useTransition();
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const today = todayDhaka();
    const partial = requestType === 'partial_day';
    const end = partial ? startDate : endDate;
    // Same rules as the server, shown while the fields are filled in.
    const invalid = startDate && end && (!partial || (startTime && endTime))
        ? leaveError({ type: requestType, start_date: startDate, end_date: end, start_time: startTime, end_time: endTime }, [], today, nowTimeDhaka())
        : null;

    // onSubmit, not action=: a form action clears the fields even when the request is refused.
    const submit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = e.currentTarget;
        setMessage(null);
        startTransition(async () => {
            const res = await submitLeaveRequest(new FormData(form));
            setMessage(res.error ? { ok: false, text: res.error } : { ok: true, text: 'Request sent for admin approval.' });
            if (!res.error) { form.reset(); setRequestType('full_day'); setStartDate(''); setEndDate(''); setStartTime(''); setEndTime(''); }
        });
    };

    return (
        <form onSubmit={submit} className="mt-3">
            {message && <div role="status" className={`alert alert-${message.ok ? 'success' : 'danger'} py-2 small`}>{message.text}</div>}
            <div className="mb-3">
               <label className="form-label">Request Type</label>
               <select name="type" className="form-select" value={requestType} onChange={(e) => setRequestType(e.target.value)}>
                  <option value="full_day">Full Day Leave</option>
                  <option value="partial_day">Partial Day Break</option>
               </select>
            </div>
            <div className="row mb-3">
               <div className="col">
                  <label className="form-label" htmlFor="leave-start">{partial ? 'Date' : 'Start Date'}</label>
                  <input id="leave-start" type="date" name="start_date" className="form-control" required min={today} value={startDate}
                     onChange={(e) => { const v = e.target.value; setStartDate(v); if (endDate && v > endDate) setEndDate(v); }} />
               </div>
               {!partial && (
                  <div className="col">
                     <label className="form-label" htmlFor="leave-end">End Date</label>
                     <input id="leave-end" type="date" name="end_date" className="form-control" required min={startDate || today} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                  </div>
               )}
            </div>

            {partial && (
                <div className="row mb-3">
                   <div className="col">
                      <label className="form-label" htmlFor="leave-from">Start Time</label>
                      <input id="leave-from" type="time" name="start_time" className="form-control" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                   </div>
                   <div className="col">
                      <label className="form-label" htmlFor="leave-to">End Time</label>
                      <input id="leave-to" type="time" name="end_time" className="form-control" required value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                   </div>
                </div>
            )}

            {invalid && <div role="alert" className="text-danger small mb-3">{invalid}</div>}

            <div className="mb-3">
               <label className="form-label">Reason</label>
               <textarea name="reason" className="form-control" rows={3}></textarea>
            </div>
            <button type="submit" disabled={pending || !!invalid} className="btn btn-primary text-white" style={{ backgroundColor: '#3346B5', border: 'none' }}>{pending ? 'Submitting…' : 'Submit Request'}</button>
         </form>
    );
}
