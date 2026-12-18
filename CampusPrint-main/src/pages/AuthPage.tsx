import React, { useEffect, useState } from 'react';
import { UserProfileData, useApp } from '../context/AppContext';
import { gmailLink, SUPPORT_EMAIL } from '../lib/gmail';

export const AuthPage: React.FC = () => {
  const {
    sessionUser,
    authError,
    userProfile,
    signInWithEmail,
    registerWithEmail,
    fetchSetupStatus,
    setupFirstAdmin,
    signOutUser,
    navigate,
  } = useApp();

  const [mode, setMode] = useState<'signin' | 'register' | 'setup'>('signin');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [setupKeyConfigured, setSetupKeyConfigured] = useState(true);
  const [setupKey, setSetupKey] = useState('');
  const [signinEmail, setSigninEmail] = useState('');
  const [signinPassword, setSigninPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regRole, setRegRole] = useState<UserProfileData['accountType']>('Student');
  const [regPassword, setRegPassword] = useState('');
  const [showSigninPwd, setShowSigninPwd] = useState(false);
  const [showRegPwd, setShowRegPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchSetupStatus().then((status) => {
      if (!active) return;
      setNeedsSetup(status.needsSetup);
      setSetupKeyConfigured(status.setupKeyConfigured);
    });
    return () => { active = false; };
  }, [fetchSetupStatus]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormNotice(null);
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(signinEmail.trim(), signinPassword);
      } else if (mode === 'setup') {
        await setupFirstAdmin({
          displayName: regName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          setupKey: setupKey.trim(),
        });
      } else {
        await registerWithEmail({
          displayName: regName.trim(),
          email: regEmail.trim(),
          phone: regMobile.trim(),
          password: regPassword,
          accountType: regRole,
        });
      }
    } catch (error) {
      setFormNotice(error instanceof Error ? error.message : 'Unable to complete your request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 bg-light-surface-container-low flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div
        id="auth-card"
        className="w-full max-w-md bg-light-surface rounded-xl border border-light-outline-variant p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg"
      >
        {sessionUser && (
          <div className="p-gutter-md rounded-lg bg-light-secondary-container border border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-light-primary truncate">
                Signed in as {userProfile.displayName}
              </span>
              <span className="font-body text-body-sm text-light-on-secondary-container truncate">
                {sessionUser.email}
              </span>
              {SUPPORT_EMAIL && (
                <a href={gmailLink(SUPPORT_EMAIL, 'Email verification request', 'Please send me a verification link for my Campus Print account.\n\nSend this from the email you registered with.')} target="_blank" rel="noreferrer" className="font-label text-label-sm text-light-primary underline">Verify email</a>
              )}
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="px-3 py-1.5 rounded-full bg-light-surface border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container-low shrink-0 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        )}

        <div className="flex flex-col gap-gutter-xs text-center">
          <h1 className="font-headline text-headline-md text-light-on-surface text-balance">
            {mode === 'setup' ? 'Create the administrator account' : mode === 'register' ? 'Create your Campus Print account' : 'Sign in to Campus Print'}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
            {mode === 'setup'
              ? 'One-time setup. This can only be done once; after that, administrators create other admin accounts from the dashboard.'
              : mode === 'register'
                ? 'Save school supply lists, reorder prints, and track deliveries.'
                : 'Access your active orders, saved school lists, and official receipts.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Authentication mode"
          className={`grid ${needsSetup ? 'grid-cols-3' : 'grid-cols-2'} p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant`}
        >
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'signin'}
            onClick={() => { setMode('signin'); setFormNotice(null); }}
            className={`py-2.5 px-4 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
              mode === 'signin' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Sign in
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={mode === 'register'}
            onClick={() => { setMode('register'); setFormNotice(null); }}
            className={`py-2.5 px-4 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
              mode === 'register' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Create account
          </button>
          {needsSetup && (
            <button
              role="tab"
              type="button"
              aria-selected={mode === 'setup'}
              onClick={() => { setMode('setup'); setFormNotice(null); }}
              className={`py-2.5 px-4 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                mode === 'setup' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Admin setup
            </button>
          )}
        </div>

        {mode === 'setup' && !setupKeyConfigured && (
          <div role="status" className="px-4 py-3 rounded-lg font-body text-body-sm bg-light-error-container text-light-on-error-container">
            Setup is disabled until ADMIN_SETUP_KEY is set on the server.
          </div>
        )}

        {(authError || formNotice) && (
          <div role="status" className="px-4 py-3 rounded-lg font-body text-body-sm bg-light-error-container text-light-on-error-container">
            {formNotice || authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          {mode === 'setup' && (
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="setup-name" className="font-label text-label-md text-light-on-surface">Full name</label>
              <input id="setup-name" type="text" required maxLength={100} value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Your full name" className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary" />
            </div>
          )}

          {mode === 'register' && (
            <>
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="reg-name" className="font-label text-label-md text-light-on-surface">Full name</label>
                <input id="reg-name" type="text" required maxLength={100} value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Your full name" className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary" />
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="reg-mobile" className="font-label text-label-md text-light-on-surface">Mobile number</label>
                <input id="reg-mobile" type="tel" required maxLength={40} value={regMobile} onChange={(e) => setRegMobile(e.target.value)} placeholder="+63 9XX XXX XXXX" className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary" />
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <label htmlFor="reg-role" className="font-label text-label-md text-light-on-surface">Account type</label>
                <select id="reg-role" value={regRole} onChange={(e) => setRegRole(e.target.value as UserProfileData['accountType'])} className="w-full rounded-md border border-light-outline-variant bg-light-surface px-3 py-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary">
                  <option value="Student">Student</option>
                  <option value="Teacher / Faculty">Teacher / Faculty</option>
                  <option value="Parent / Guardian">Parent / Guardian</option>
                </select>
              </div>
            </>
          )}

          <div className="flex flex-col gap-gutter-sm">
            <label htmlFor={mode === 'signin' ? 'signin-email' : 'reg-email'} className="font-label text-label-md text-light-on-surface">Email address</label>
            <input id={mode === 'signin' ? 'signin-email' : 'reg-email'} type="email" required maxLength={160} value={mode === 'signin' ? signinEmail : regEmail} onChange={(e) => mode === 'signin' ? setSigninEmail(e.target.value) : setRegEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary" />
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <label htmlFor={mode === 'signin' ? 'signin-password' : 'reg-password'} className="font-label text-label-md text-light-on-surface">Password</label>
              {mode === 'signin' && (
                SUPPORT_EMAIL ? (
                    <a href={gmailLink(SUPPORT_EMAIL, 'Password reset request', 'Please send me a password reset link for my Campus Print account.\n\nSend this from the email you registered with.')} target="_blank" rel="noreferrer" className="font-label text-label-sm text-light-primary hover:underline">Forgot password?</a>
                  ) : (
                    <button type="button" onClick={() => setFormNotice('Please contact the Campus Print administrator to reset your password.')} className="font-label text-label-sm text-light-primary hover:underline cursor-pointer">Forgot password?</button>
                  )
              )}
            </div>
            <div className="relative">
              <input
                id={mode === 'signin' ? 'signin-password' : 'reg-password'}
                type={(mode === 'signin' ? showSigninPwd : showRegPwd) ? 'text' : 'password'}
                required minLength={8} maxLength={128}
                value={mode === 'signin' ? signinPassword : regPassword}
                onChange={(e) => mode === 'signin' ? setSigninPassword(e.target.value) : setRegPassword(e.target.value)}
                placeholder={mode === 'signin' ? 'Enter your password' : 'At least 8 characters'}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface pl-4 pr-11 py-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
              <button type="button" onClick={() => mode === 'signin' ? setShowSigninPwd((v) => !v) : setShowRegPwd((v) => !v)} aria-label="Toggle password visibility" className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer">
                <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">{(mode === 'signin' ? showSigninPwd : showRegPwd) ? 'visibility_off' : 'visibility'}</span>
              </button>
            </div>
          </div>

          {mode === 'setup' && (
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="setup-key" className="font-label text-label-md text-light-on-surface">Setup key</label>
              <input id="setup-key" type="password" required maxLength={200} value={setupKey} onChange={(e) => setSetupKey(e.target.value)} placeholder="The ADMIN_SETUP_KEY set on the server" className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary" />
            </div>
          )}

          <button type="submit" disabled={busy} className="w-full mt-2 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change cursor-pointer">
            <span>{busy ? 'Please wait...' : mode === 'signin' ? 'Sign in with email' : mode === 'setup' ? 'Create administrator' : 'Create account'}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant">Signed-in view</span>
            <button type="button" onClick={() => navigate('customer')} className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary hover:underline cursor-pointer">
              <span>Go to Customer Dashboard</span>
              <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">arrow_forward</span>
            </button>
          </div>
          <div className="flex items-center justify-between text-light-on-surface-variant">
            {sessionUser && (userProfile.role === 'staff' || userProfile.role === 'admin') && (
              <button type="button" onClick={() => navigate('staff')} className="font-label text-label-sm hover:text-light-primary underline cursor-pointer">Staff Portal</button>
            )}
            {sessionUser && userProfile.role === 'admin' && (
              <button type="button" onClick={() => navigate('admin')} className="font-label text-label-sm hover:text-light-primary underline cursor-pointer">Admin Dashboard</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
