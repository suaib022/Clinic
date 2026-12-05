'use client';
import React from 'react';
import { useFormStatus } from 'react-dom';

// Submit button that shows a pending label and disables itself while the form is saving.
export default function SubmitButton({ children, pendingLabel = 'Saving…', className = 'btn admin-btn-primary', confirm, disabled = false }: {
  children: React.ReactNode; pendingLabel?: string; className?: string; confirm?: string; disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending || disabled}
      aria-busy={pending}
      onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
