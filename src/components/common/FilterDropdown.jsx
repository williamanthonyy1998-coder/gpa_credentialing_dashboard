import React from 'react';

export default function FilterDropdown({
  label,
  value,
  onChange,
  options = [],
  className = ''
}) {
  return (
    <label className={`dir-filter ${className}`.trim()}>
      {label ? <span>{label}</span> : null}
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {options.map((opt) => (
          <option key={String(opt.value)} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
