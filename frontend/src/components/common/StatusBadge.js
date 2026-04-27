import React from 'react';

const statusMap = {
  pending_verification: { label: 'Pending Verification', cls: 'badge-pending' },
  verification_in_progress: { label: 'Verification In Progress', cls: 'badge-pending' },
  verified: { label: 'Verified', cls: 'badge-verified' },
  negotiation: { label: 'In Negotiation', cls: 'badge-negotiation' },
  sold: { label: 'Sold', cls: 'badge-sold' },
  refurbish: { label: 'Refurbish', cls: 'badge-refurbish' },
  recycle: { label: 'Recycle', cls: 'badge-recycle' },
  rejected: { label: 'Rejected', cls: 'badge-rejected' },
  pending: { label: 'Pending', cls: 'badge-pending' },
  accepted: { label: 'Accepted', cls: 'badge-verified' },
  in_progress: { label: 'In Progress', cls: 'badge-pending' },
  completed: { label: 'Completed', cls: 'badge-verified' },
  active: { label: 'Active', cls: 'badge-blue' },
  approved: { label: 'Approved', cls: 'badge-verified' },
  resale: { label: 'Resale', cls: 'badge-verified' },
};

export default function StatusBadge({ status }) {
  const s = statusMap[status] || { label: status, cls: 'badge-gray' };
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}
