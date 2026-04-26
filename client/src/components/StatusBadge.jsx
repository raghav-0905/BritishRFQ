import React from 'react';

const statusConfig = {
  active: { class: 'badge-active', label: 'Active', dot: 'bg-emerald-400' },
  closed: { class: 'badge-closed', label: 'Closed', dot: 'bg-slate-400' },
  force_closed: { class: 'badge-force-closed', label: 'Force Closed', dot: 'bg-rose-400' },
  draft: { class: 'badge-draft', label: 'Draft', dot: 'bg-amber-400' },
};

export default function StatusBadge({ status }) {
  const config = statusConfig[status] || statusConfig.draft;

  return (
    <span className={config.class}>
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot} mr-1.5 ${status === 'active' ? 'animate-pulse' : ''}`} />
      {config.label}
    </span>
  );
}
