import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BriefcaseBusiness,
  Eye,
  EyeOff,
  FileCheck2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import api, { persistSessionUser } from '../../api/client';

function CredentialArtwork() {
  return (
    <svg className="login-illustration" viewBox="0 0 560 360" role="img" aria-label="Illustration of secure healthcare credential documents">
      <defs>
        <linearGradient id="art-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F5FFFF" />
          <stop offset="1" stopColor="#9CEEFF" />
        </linearGradient>
        <linearGradient id="art-blue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#36E9F4" />
          <stop offset="1" stopColor="#087FCB" />
        </linearGradient>
        <linearGradient id="art-deep" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#087EBD" />
          <stop offset="1" stopColor="#073D83" />
        </linearGradient>
        <filter id="art-shadow" x="-40%" y="-40%" width="180%" height="190%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="12" />
          <feOffset dy="12" />
          <feComponentTransfer><feFuncA type="linear" slope=".28" /></feComponentTransfer>
          <feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <ellipse cx="286" cy="310" rx="224" ry="25" fill="#11CBE9" opacity=".2" />
      <path d="M84 275 325 206l174 57-242 79Z" fill="#073E7C" opacity=".9" />
      <path d="m84 275 241-69v24L84 300Z" fill="#0B76B4" />
      <path d="m325 206 174 57v23l-174-56Z" fill="#07538E" />
      <g filter="url(#art-shadow)" transform="rotate(-8 300 170)">
        <rect x="205" y="55" width="198" height="220" rx="18" fill="#0A5B9D" opacity=".5" />
        <rect x="187" y="42" width="202" height="226" rx="17" fill="url(#art-deep)" />
        <rect x="164" y="27" width="202" height="230" rx="17" fill="url(#art-card)" />
        <rect x="183" y="49" width="164" height="12" rx="6" fill="#B5DCEB" />
        <circle cx="228" cy="112" r="27" fill="#BCEBFA" />
        <circle cx="228" cy="103" r="10" fill="#248DC1" />
        <path d="M209 132c3-17 35-17 38 0" fill="#248DC1" />
        <rect x="268" y="91" width="61" height="8" rx="4" fill="#5A9FC0" />
        <rect x="268" y="108" width="48" height="6" rx="3" fill="#A3C9D9" />
        <rect x="190" y="161" width="139" height="7" rx="3.5" fill="#A8CBD9" />
        <rect x="190" y="179" width="124" height="7" rx="3.5" fill="#C0DCE6" />
        <rect x="190" y="197" width="93" height="7" rx="3.5" fill="#C0DCE6" />
        <circle cx="315" cy="218" r="25" fill="url(#art-blue)" stroke="#E9FFFF" strokeWidth="4" />
        <path d="m303 218 8 8 16-18" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g filter="url(#art-shadow)">
        <path d="M107 242c-17-9-24-26-16-39 7-11 22-13 33-4 9 8 8 20 1 28-7 8-17 8-24 2" fill="none" stroke="#D8FAFF" strokeWidth="7" strokeLinecap="round" />
        <path d="M111 236c13 16 20 34 39 33 17-1 22-18 14-30-8-11-25-7-25 6 0 10 11 15 19 9" fill="none" stroke="#B8F4FF" strokeWidth="7" strokeLinecap="round" />
        <path d="M158 248c12-18 27-25 39-17 11 7 8 22-3 28-9 5-19 0-19-9" fill="none" stroke="#D8FAFF" strokeWidth="6" strokeLinecap="round" />
        <circle cx="196" cy="252" r="10" fill="#D8FAFF" />
        <circle cx="196" cy="252" r="5" fill="#0C82B8" />
      </g>
      <path d="M407 84h36m-18-18v36" stroke="#40E9F2" strokeWidth="2" strokeLinecap="round" opacity=".65" />
      <circle cx="450" cy="145" r="4" fill="#51F0F4" />
      <circle cx="120" cy="92" r="3" fill="#51F0F4" />
      <path d="M36 190c30-26 57-34 82-28" fill="none" stroke="#3CE1F0" strokeWidth="1.5" opacity=".45" />
    </svg>
  );
}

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
    <main className="login-screen">
      <section className="login-visual" aria-label="GPA eClinic platform overview">
        <div className="login-visual-glow" />
        <div className="login-brand">
          <span className="login-brand-icon"><ShieldCheck size={25} strokeWidth={2.2} /></span>
          <span className="login-brand-copy"><strong>GPA <span>eClinic</span></strong><small>CREDENTIALING PLATFORM</small></span>
        </div>
        <div className="login-visual-content">
          <div className="login-status"><i /> HEALTHCARE OPERATIONS, CONNECTED <span /></div>
          <h1>Credentialing clarity.<br /><em>Confidence</em> in every step.</h1>
          <p className="login-visual-description">One secure workspace for provider data, facility credentials, payer enrollment, and the teams moving healthcare forward.</p>
          <ul className="login-benefits">
            <li><span><UsersRound size={17} /></span>Connected provider &amp; facility records</li>
            <li><span><FileCheck2 size={17} /></span>Credential and enrollment visibility</li>
            <li><span><ShieldCheck size={17} /></span>Secure, auditable workflows</li>
          </ul>
          <CredentialArtwork />
        </div>
        <div className="login-visual-footer"><LockKeyhole size={13} /> SECURE WORKSPACE ACCESS <b /> <i>Built for healthcare teams</i></div>
      </section>

      <section className="login-access">
        <div className="login-access-top">
          <span><BriefcaseBusiness size={15} /> YOUR WORKSPACE</span>
          <span><LockKeyhole size={15} /> SECURE SIGN IN</span>
        </div>
        <form className="login-panel" onSubmit={submit}>
          <div className="login-panel-icon"><Activity size={25} /></div>
          <span className="login-eyebrow">WELCOME BACK</span>
          <h2>Sign in to your workspace</h2>
          <p className="login-intro">Enter your account details to continue to GPA eClinic.</p>
          <label className="login-field-label" htmlFor="login-email">Email address</label>
          <div className="login-input-wrap">
            <Mail size={17} aria-hidden="true" />
            <input id="login-email" className="login-input" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username" placeholder="you@organization.com" />
          </div>
          <label className="login-field-label login-password-label" htmlFor="login-password">Password</label>
          <div className="login-input-wrap login-password-wrap">
            <LockKeyhole size={17} aria-hidden="true" />
            <input id="login-password" className="login-input" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" />
            <button type="button" className="login-eye-button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
            <button type="button" className="login-show-button" onClick={() => setShowPassword(v => !v)}>{showPassword ? 'Hide' : 'Show'}</button>
          </div>
          {error && <div className="login-error" role="alert">{error}</div>}
          <button type="submit" className="login-submit" disabled={busy}>{busy ? 'Signing in…' : <>Sign In <ArrowRight size={17} /></>}</button>
          <div className="login-panel-bottom">
            <Link to="/forgot-password">Forgot password?</Link>
            <label className="login-remember">
              <input type="checkbox" aria-label="Keep me signed in on this device" />
              <span>Keep me signed in on this device</span>
            </label>
          </div>
        </form>
        <p className="login-copyright">© 2026 GPA eClinic. All rights reserved.</p>
      </section>
    </main>
  );
}
