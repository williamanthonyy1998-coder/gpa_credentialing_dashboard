import React from 'react';
import { Link } from 'react-router-dom';

export default function StatCard({
  label,
  value,
  icon: Icon,
  to,
  hint,
  tone = 'default',
  active,
  inactive,
  status,
  category
}) {
  const hasSplit = active != null || inactive != null;
  const splitHint = hasSplit
    ? `${active ?? 0} active · ${inactive ?? 0} inactive`
    : hint;

  const body = (
    <>
      {Icon && (
        <div className={`metric-icon tone-${tone}`}>
          <Icon size={19} aria-hidden="true" />
        </div>
      )}
      <span className={category ? 'metric-category' : undefined}>{label}</span>
      <strong>{value ?? 0}</strong>
      {status ? <em className={`metric-status tone-${tone}`}>{status}</em> : null}
      {splitHint ? <small>{splitHint}</small> : null}
    </>
  );

  if (to) {
    return <Link to={to} className="metric-card metric-card-link">{body}</Link>;
  }
  return <div className="metric-card">{body}</div>;
}
