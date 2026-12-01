import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ICONS = {
  success: CheckCircle2,
  warning: Info,
  error: XCircle,
  info: Info
};

export default function ToastViewport() {
  const [toast, setToast] = useState(null);
  const timeoutRef = useRef(null);
  const idRef = useRef(0);

  useEffect(() => {
    function onToast(event) {
      const message = event.detail?.message;
      if (!message) return;
      window.clearTimeout(timeoutRef.current);
      idRef.current += 1;
      setToast({
        id: idRef.current,
        message,
        tone: ICONS[event.detail?.tone] ? event.detail.tone : 'info'
      });
      timeoutRef.current = window.setTimeout(() => setToast(null), 3600);
    }
    window.addEventListener('gpa:toast', onToast);
    return () => {
      window.removeEventListener('gpa:toast', onToast);
      window.clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!toast) return null;
  const Icon = ICONS[toast.tone];
  return (
    <div className={`app-toast app-toast--${toast.tone}`} role="status" aria-live="polite" key={toast.id}>
      <Icon size={17} aria-hidden="true" />
      <span>{toast.message}</span>
      <button type="button" className="app-toast-close" aria-label="Dismiss notification" onClick={() => {
        window.clearTimeout(timeoutRef.current);
        setToast(null);
      }}><X size={15} /></button>
    </div>
  );
}
