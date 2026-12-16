import React from 'react';

export default function DetailSection({ title, children, actions }) {
  return (
    <section className="dir-detail-section">
      <div className="dir-detail-section-head">
        <h3>{title}</h3>
        {actions}
      </div>
      <div className="dir-detail-grid">{children}</div>
    </section>
  );
}

export function DetailItem({ label, value }) {
  const content = value == null || value === '' ? '—' : value;
  return (
    <div className="dir-detail-item">
      <span>{label}</span>
      <strong>{content}</strong>
    </div>
  );
}
