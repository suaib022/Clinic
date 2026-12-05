import React from 'react';
import type { Slot } from '@/lib/slots';

// Shows generated slots for one doctor and date. Taken, break and past slots are shown but disabled.
export default function SlotPicker({ slots, message, name = 'slot', selected }: { slots: Slot[]; message: string; name?: string; selected?: string }) {
  if (!slots.length) return <p className="admin-hint">{message || 'No slots for this day.'}</p>;
  return (
    <fieldset className="admin-slots">
      <legend className="admin-hint mb-2">Choose a time ({slots.filter((s) => s.available).length} free)</legend>
      <div className="admin-slot-grid">
        {slots.map((s) => (
          <label key={s.start_time} className={`admin-slot ${s.available ? '' : 'is-taken'}`}>
            <input type="radio" name={name} value={s.start_time} disabled={!s.available} defaultChecked={s.start_time === selected} />
            <span>{s.time}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
