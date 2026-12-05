'use client';
import React from 'react';

export default function PrintButton({ label = 'Print' }: { label?: string }) {
  return <button type="button" className="btn admin-btn-ghost" onClick={() => window.print()}><i className="bi bi-printer me-1" aria-hidden="true" />{label}</button>;
}
