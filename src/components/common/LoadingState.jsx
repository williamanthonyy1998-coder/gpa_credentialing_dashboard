import React from 'react';

export default function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="dir-loading" role="status" aria-live="polite">
      <div className="dir-spinner" />
      <p>{label}</p>
    </div>
  );
}
