import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowRight, LockKeyhole, Activity, CheckCircle2, Building2 } from 'lucide-react';
import api, { persistSessionUser } from '../../api/client';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/auth/login', { email, password });
      persistSessionUser(r.data.user, r.data.tenants, r.data.defaultTenantId);
      const role = r.data.user?.role;
      if (role === 'EXTERNAL_PROVIDER') nav('/provider-portal');
      else if (role === 'CLIENT_USER') nav('/portal');
      else nav('/');
    } catch (err) {
      const apiMessage = err.response?.data?.error;
      if (apiMessage) setError(typeof apiMessage === 'string' ? apiMessage : 'Sign-in failed');
      else if (err.code === 'ERR_NETWORK' || !err.response) {
        setError('Could not connect to the API. Check that the backend is running and CORS allows this origin.');
      } else {
        setError('Sign-in failed. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page login-page-premium">
      <section className="login-art login-art-premium" aria-label="eClinicAssist platform introduction">
        <div className="login-brand-row">
          <div className="brand-mark"><ShieldCheck size={25} aria-hidden="true" /></div>
          <div className="login-brand-name">eClinic<span>Assist</span><small> CREDENTIALING PLATFORM</small></div>
        </div>

        <div className="login-hero-copy">
          <span className="login-kicker"><span className="login-kicker-dot" /> HEALTHCARE OPERATIONS, CONNECTED</span>
          <h1>Credentialing clarity.<br /><em>Confidence</em> in every step.</h1>
          <p>One secure workspace for provider data, facility credentials, payer enrollment, and the teams moving healthcare forward.</p>
          <div className="login-feature-list">
            <div><span><CheckCircle2 size={16} /></span><b>Connected provider & facility records</b></div>
            <div><span><CheckCircle2 size={16} /></span><b>Credential and enrollment visibility</b></div>
            <div><span><CheckCircle2 size={16} /></span><b>Secure, auditable workflows</b></div>
          </div>
        </div>

        <div className="login-credential-art" aria-hidden="true">
          <div className="credential-platform">
            <div className="credential-sheet credential-sheet-back"></div>
            <div className="credential-sheet credential-sheet-mid"></div>
            <div className="credential-sheet credential-sheet-front">
              <div className="credential-avatar"><Building2 size={31} /></div>
              <div className="credential-lines"><i></i><i></i><i></i></div>
              <div className="credential-seal"><CheckCircle2 size={31} /></div>
            </div>
            <div className="credential-stethoscope"><Activity size={58} /></div>
          </div>
        </div>

        <div className="login-art-bottom">
          <div className="login-trust-mark"><LockKeyhole size={14} /> SECURE WORKSPACE ACCESS</div>
          <span>Built for healthcare teams</span>
        </div>
        <div className="login-orbit login-orbit-one" />
        <div className="login-orbit login-orbit-two" />
      </section>

      <section className="login-panel-premium">
        <div className="login-panel-top"><span><Building2 size={15} /> YOUR WORKSPACE</span><span className="login-secure-label"><LockKeyhole size={13} /> SECURE SIGN IN</span></div>
        <form className="login-card login-card-premium" onSubmit={submit}>
          <div className="login-card-icon"><Activity size={21} /></div>
          <span className="eyebrow">WELCOME BACK</span>
          <h2>Sign in to your workspace</h2>
          <p className="muted">Enter your account details to continue to eClinicAssist.</p>
          <label htmlFor="login-email">Email address
            <input id="login-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username" placeholder="you@organization.com" />
          </label>
          <label htmlFor="login-password">Password
            <div className="login-password-row">
              <input id="login-password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" placeholder="Enter your password" />
              <button type="button" className="ghost-btn login-password-toggle" onClick={() => setShowPassword(v => !v)} aria-pressed={showPassword}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button type="submit" className="primary full login-submit" disabled={busy}>
            {busy ? 'Signing in…' : <>Sign in <ArrowRight size={17} /></>}
          </button>
          <div className="login-card-footer"><Link to="/forgot-password">Forgot password?</Link><span><LockKeyhole size={12} /> Your session is protected</span></div>
        </form>
        <div className="login-panel-foot">© {new Date().getFullYear()} eClinicAssist. All rights reserved.</div>
      </section>
    </main>
  );
}
