import React from 'react';

const STATUS_STYLES = {
  booked: 'bg-slate-100 text-slate-700 border-slate-200',
  checked_in: 'bg-sky-50 text-sky-700 border-sky-200',
  in_consultation: 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-1 ring-emerald-200',
  skipped: 'bg-amber-50 text-amber-800 border-amber-200',
  done: 'bg-teal-50 text-teal-800 border-teal-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  no_show: 'bg-red-100 text-red-800 border-red-200',
  scheduled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  in_progress: 'bg-emerald-50 text-emerald-700 border-emerald-300',
  closed: 'bg-slate-200 text-slate-700 border-slate-300',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

const STATUS_LABELS = {
  booked: 'Booked',
  checked_in: 'Checked In',
  in_consultation: 'In Consultation',
  skipped: 'Skipped (1st)',
  done: 'Done',
  cancelled: 'Cancelled',
  no_show: 'No Show',
  scheduled: 'Scheduled',
  in_progress: 'In Progress',
  closed: 'Closed',
  pending: 'Pending Review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function QueueStatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export function SlotTypeBadge({ slotType, promotedFromEstimated }) {
  if (slotType === 'confirmed') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200"
        title="Guaranteed slot within confirmed limit"
      >
        Confirmed {promotedFromEstimated ? '★ Promoted' : ''}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"
      title="Estimated slot (16+): rough timing and may change"
    >
      Estimated (Rough ETA)
    </span>
  );
}
