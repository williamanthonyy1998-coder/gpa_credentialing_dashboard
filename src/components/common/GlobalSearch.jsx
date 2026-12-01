import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import api from '../../api/client';

export default function GlobalSearch() {
  const nav = useNavigate();
  const wrapRef = useRef(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const requestSequence = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setLoading(false);
      setError('');
      setActiveIndex(-1);
      return undefined;
    }

    const requestId = ++requestSequence.current;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const timer = window.setTimeout(async () => {
      try {
        const r = await api.get('/search', {
          params: { q: term, limit: 8 },
          signal: controller.signal
        });
        if (requestId !== requestSequence.current) return;
        const nextResults = Array.isArray(r.data?.results) ? r.data.results : [];
        setResults(nextResults);
        setActiveIndex(-1);
        setOpen(true);
      } catch (e) {
        if (requestId !== requestSequence.current || controller.signal.aborted) return;
        setResults([]);
        setError(e.response?.data?.error || 'Search is temporarily unavailable. Try again.');
        setOpen(true);
      } finally {
        if (requestId === requestSequence.current) setLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  useEffect(() => {
    function onDoc(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  function pick(r) {
    if (r.href) nav(r.href);
    setQ('');
    setResults([]);
    setActiveIndex(-1);
    setError('');
    setOpen(false);
  }

  return (
    <div className="global-search-wrap" ref={wrapRef}>
      <div className="global-search-box" aria-busy={loading}>
        <Search size={15} />
        <input
          type="search"
          placeholder="Search directory, enrollments, tasks…"
          value={q}
          role="combobox"
          aria-label="Global search"
          aria-autocomplete="list"
          aria-controls="global-search-results"
          aria-expanded={open && q.trim().length >= 2}
          aria-activedescendant={activeIndex >= 0 ? `global-search-option-${activeIndex}` : undefined}
          onChange={(e) => {
            setQ(e.target.value);
            setResults([]);
            setError('');
            setActiveIndex(-1);
            if (e.target.value.trim().length >= 2) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && results.length) {
              e.preventDefault();
              setOpen(true);
              setActiveIndex(i => Math.min(i + 1, results.length - 1));
            } else if (e.key === 'ArrowUp' && results.length) {
              e.preventDefault();
              setActiveIndex(i => Math.max(i - 1, 0));
            } else if (e.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
              e.preventDefault();
              pick(results[activeIndex]);
            } else if (e.key === 'Escape') {
              setOpen(false);
              setActiveIndex(-1);
            }
          }}
          onFocus={() => { if (q.trim().length >= 2) setOpen(true); }}
        />
        {loading && <span className="global-search-hint" role="status" aria-live="polite">Searching…</span>}
      </div>
      {open && q.trim().length >= 2 && (
        <div className="global-search-dropdown" id="global-search-results" role="listbox" aria-label="Search results">
          {error && <div className="global-search-empty" role="status">{error}</div>}
          {!error && !results.length && !loading && (
            <div className="global-search-empty" role="status">No matches for “{q.trim()}”.</div>
          )}
          {results.map((r, index) => (
            <button
              type="button"
              id={`global-search-option-${index}`}
              role="option"
              aria-selected={activeIndex === index}
              key={`${r.type}-${r.id}`}
              className={`global-search-row${activeIndex === index ? ' active' : ''}`}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => pick(r)}
            >
              <b>{r.label}</b>
              <span>
                <em>{r.type}</em>
                {r.meta ? ` · ${r.meta}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
