import React from 'react';

export default function FormField({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
  className = ''
}) {
  return (
    <label className={`dir-field ${className}`.trim()} htmlFor={htmlFor}>
      <span className="dir-field-label">
        {label}
        {required ? <em>*</em> : null}
      </span>
      {children}
      {hint ? <small className="dir-field-hint">{hint}</small> : null}
      {error ? <small className="dir-field-error">{error}</small> : null}
    </label>
  );
}
