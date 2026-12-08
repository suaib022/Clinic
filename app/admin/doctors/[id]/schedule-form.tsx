'use client';
import React from 'react';
import { addDoctorSchedule } from '../actions';
import SubmitButton from '@/components/admin/SubmitButton';
import { DAYS, scheduleError } from '@/lib/timeRules';

export default function ScheduleForm({ doctorId, takenDays }: { doctorId: string; takenDays: number[] }) {
  const [error, setError] = React.useState<string | null>(null);

  // setCustomValidity makes the browser itself refuse to submit; the server checks the same rules again.
  const check = (e: React.FormEvent<HTMLFormElement>) => {
    const f = e.currentTarget;
    const field = (n: string) => f.elements.namedItem(n) as HTMLInputElement;
    const start = field('start_time').value, end = field('end_time').value;
    const problem = start && end ? scheduleError(start, end, Number(field('slot_duration_minutes').value)) : null;
    field('end_time').setCustomValidity(problem ?? '');
    setError(problem);
  };

  if (takenDays.length === DAYS.length) return <p className="admin-hint mt-3">Every day has hours. Remove a day to change it.</p>;
  return (
    <form action={addDoctorSchedule} onInput={check} onReset={() => setError(null)} className="admin-form mt-3">
      <input type="hidden" name="doctor_id" value={doctorId} />
      <label htmlFor="day_of_week">Add a day</label>
      <select id="day_of_week" name="day_of_week" required defaultValue="" className="admin-select w-100 mb-2">
        <option value="" disabled>Day</option>
        {DAYS.map((d, i) => <option key={d} value={i} disabled={takenDays.includes(i)}>{d}{takenDays.includes(i) ? ' (already added)' : ''}</option>)}
      </select>
      <div className="d-flex gap-2 mb-2">
        <input name="start_time" type="time" required aria-label="Start time" className="admin-select w-100" />
        <input name="end_time" type="time" required aria-label="End time" aria-describedby="schedule-error" className="admin-select w-100" />
      </div>
      <input name="slot_duration_minutes" type="number" min={5} max={60} step={1} defaultValue={10} required aria-label="Slot minutes" className="admin-select w-100 mb-2" />
      {error && <p id="schedule-error" role="alert" className="text-danger small mb-2">{error}</p>}
      <SubmitButton className="btn admin-btn-primary w-100" pendingLabel="Adding…">Add to schedule</SubmitButton>
    </form>
  );
}
