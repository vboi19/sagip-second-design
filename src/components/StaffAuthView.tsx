import React, { useEffect, useState } from 'react';
import { useSagip } from '../context/SagipContext';

type AuthSubView =
  | 'login'
  | 'mfa'
  | 'enroll'
  | 'forgot'
  | 'forgot-sent'
  | 'reset'
  | 'reset-expired'
  | 'reset-done'
  | 'setup'
  | 'expired';

const SAMPLE_SETUP_KEY = 'JBSW Y3DP EHPK 3PXP';

export function StaffAuthView() {
  const {
    settings,
    staffUsers,
    pendingMfaUser,
    sessionExpiredReason,
    clearSessionExpired,
    staffAuthStep1,
    staffAuthStep2,
    enrollPendingAuthenticator,
    requestPasswordReset,
    resetPasswordWithToken,
    quickDemoStaffLogin,
    cancelPendingMfa,
    completeStaffSetup,
    setPage,
  } = useSagip();

  const [subView, setSubView] = useState<AuthSubView>('login');
  const [email, setEmail] = useState('maria.santos@barangay.gov.ph');
  const [password, setPassword] = useState('barangay-vawc-2026');
  const [mfaCode, setMfaCode] = useState('');
  const [enrollCode, setEnrollCode] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [keyCopied, setKeyCopied] = useState(false);

  const [forgotEmail, setForgotEmail] = useState('maria.santos@barangay.gov.ph');
  const [resetToken, setResetToken] = useState('SAGIP-RESET-2026');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');

  const [setupTokenInput, setSetupTokenInput] = useState('SAGIP-INVITE-0912');
  const [setupPassword, setSetupPassword] = useState('staff-secure-2026');
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  useEffect(() => {
    if (pendingMfaUser) {
      setSubView(pendingMfaUser.requiresEnrollment ? 'enroll' : 'mfa');
      setErrorMsg('');
    } else if (sessionExpiredReason) {
      setSubView('expired');
      setErrorMsg('');
    }
  }, [pendingMfaUser, sessionExpiredReason]);

  const handleStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    const res = staffAuthStep1(email, password);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = staffAuthStep2(mfaCode);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleEnroll = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = enrollPendingAuthenticator(enrollCode);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
      return;
    }
    if (!pendingMfaUser) {
      setNoticeMsg('Authenticator verification confirmed. You can now sign in to your desk.');
      setEnrollCode('');
      setSubView('login');
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    requestPasswordReset(forgotEmail);
    setSubView('forgot-sent');
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (resetPassword !== resetConfirm) {
      setErrorMsg('Passwords do not match. Please enter the same new password twice.');
      return;
    }
    const res = resetPasswordWithToken(resetToken, resetPassword);
    if (!res.ok) {
      if (res.error?.toLowerCase().includes('expired')) {
        setSubView('reset-expired');
      } else {
        setErrorMsg(res.error || 'Unable to reset password.');
      }
      return;
    }
    setResetPassword('');
    setResetConfirm('');
    setSubView('reset-done');
  };

  const handleCompleteSetup = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (setupPassword.trim().length < 8) {
      setErrorMsg('Please choose a password of at least 8 characters.');
      return;
    }
    const cleaned = setupTokenInput.replace('?setup=', '').trim();
    const res = completeStaffSetup(cleaned);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
      return;
    }
    setNoticeMsg('Account setup complete. Now enroll your authenticator app before signing in.');
    setSubView('enroll');
  };

  const copySetupKey = () => {
    try {
      navigator.clipboard?.writeText(SAMPLE_SETUP_KEY.replace(/\s+/g, ''));
    } catch {
      // ignore clipboard restriction
    }
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 2000);
  };

  const demoAccounts = staffUsers.filter((u) => u.status === 'Active');

  const subHeaderLabel: Record<AuthSubView, string> = {
    login: 'Authorised personnel only',
    mfa: 'Second verification step · Required',
    enroll: 'First sign-in · Authenticator setup',
    forgot: 'Account recovery',
    'forgot-sent': 'Neutral confirmation',
    reset: 'Single-use password reset',
    'reset-expired': 'Link invalid or expired',
    'reset-done': 'Password updated',
    setup: 'Invitation · One-time setup',
    expired: 'Session ended · Inactivity timeout',
  };

  return (
    <article className="paper-sheet px-6 sm:px-12 py-8 sm:py-10 space-y-6">
      {/* Masthead matching Page 13 */}
      <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b-[1.5px] border-[#181614]">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
            {settings.barangayName.toUpperCase()} · VAWC DESK
          </p>
          <h1 className="font-typewriter text-2xl sm:text-[28px] text-[#181614] mt-0.5">
            LOGBOOK · STAFF SIGN-IN
          </h1>
        </div>
        <span className="font-mono text-xs text-[#5C554B]">{subHeaderLabel[subView]}</span>
      </header>

      {errorMsg && (
        <div
          role="alert"
          className="bg-[#F9E4E1] border border-dashed border-[#C4251C] px-4 py-3 font-mono text-xs text-[#C4251C] font-bold"
        >
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="bg-[#F4EFE1] border-[1.5px] border-[#181614] px-4 py-3 font-mono text-xs text-[#181614]">
          {noticeMsg}
        </div>
      )}

      {/* MAIN SIGN-IN VIEW (Page 13 exact 2-column layout) */}
      {subView === 'login' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 cols: Underlined paper form */}
            <form onSubmit={handleStep1} className="lg:col-span-7 space-y-5">
              <h2 className="font-typewriter text-2xl text-[#181614]">Sign in to the desk.</h2>

              <div className="space-y-1">
                <label
                  htmlFor="staff-email"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
                >
                  WORK EMAIL
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none focus:border-[#1E4D9B]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="staff-pass"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
                >
                  PASSWORD
                </label>
                <input
                  id="staff-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none focus:border-[#1E4D9B]"
                />
              </div>

              <p className="font-mono text-[11px] text-[#5C554B]">
                Next step: 6-digit one-time verification code (mandatory for all staff).
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  SIGN IN →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setNoticeMsg('');
                    setSubView('forgot');
                  }}
                  className="font-mono text-xs text-[#4D473F] underline underline-offset-4 hover:text-[#181614] cursor-pointer"
                >
                  Forgot password
                </button>
              </div>
            </form>

            {/* Right 5 cols: Dashed DEMO ONLY · ONE-CLICK SIGN-IN box */}
            <aside className="lg:col-span-5 border border-dashed border-[#7D756A] bg-[#F4EFE1]/65 p-5 space-y-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]">
                  DEMO ONLY · ONE-CLICK SIGN-IN
                </p>
                <p className="font-mono text-[11px] text-[#5C554B] mt-1 leading-relaxed">
                  Skip password &amp; OTP to inspect each role workspace immediately.
                </p>
              </div>

              <div className="divide-y divide-[#BDB4A3] border-t border-b border-[#BDB4A3]">
                {demoAccounts.map((acc) => (
                  <div
                    key={acc.userId}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#181614] truncate">
                        {acc.fullName}
                      </p>
                      <p className="font-mono text-[11px] text-[#5C554B]">
                        {acc.role === 'DeskOfficer' ? 'Desk Officer' : 'Administrator'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => quickDemoStaffLogin(acc.email)}
                      className="px-3 py-1.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#181614] hover:text-[#FBF9F2] font-mono text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      SIGN IN
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setNoticeMsg('');
                    setSubView('setup');
                  }}
                  className="text-[#1E4D9B] underline underline-offset-4 cursor-pointer"
                >
                  Have a setup token?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setNoticeMsg('');
                    setSubView('enroll');
                  }}
                  className="text-[#4D473F] hover:text-[#181614] underline underline-offset-4 cursor-pointer"
                >
                  Authenticator setup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setNoticeMsg('');
                    setSubView('expired');
                  }}
                  className="text-[#4D473F] hover:text-[#181614] underline underline-offset-4 cursor-pointer"
                >
                  Session ended screen
                </button>
              </div>
            </aside>
          </div>

          <div className="pt-4 border-t border-[#BDB4A3] flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-[#5C554B]">
            <p>
              Every sign-in is recorded in the audit log. Administrators cannot open case files.
            </p>
            <button
              type="button"
              onClick={() => {
                cancelPendingMfa();
                clearSessionExpired();
                setPage('home');
              }}
              className="underline underline-offset-4 text-[#181614] cursor-pointer whitespace-nowrap"
            >
              ← Return to Form S-1
            </button>
          </div>
        </div>
      )}

      {/* SESSION ENDED VIEW */}
      {subView === 'expired' && (
        <div className="max-w-xl space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">Your session has ended.</h2>
          <div className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-4 font-mono text-xs text-[#7D1A14] space-y-1.5">
            <p className="font-bold uppercase tracking-wider text-[#C4251C]">
              PROTECTED WORKSPACE CLEARED
            </p>
            <p className="leading-relaxed">
              {sessionExpiredReason ||
                'Your session ended after inactivity to protect case privacy.'}{' '}
              No case narratives, reporter identities, or previous screen previews are kept visible while signed out.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                clearSessionExpired();
                setSubView('login');
              }}
              className="px-5 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              SIGN IN AGAIN →
            </button>
            <button
              type="button"
              onClick={() => {
                clearSessionExpired();
                setPage('home');
              }}
              className="px-4 py-2.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#F4EFE1] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              RETURN TO FORM S-1
            </button>
          </div>
        </div>
      )}

      {/* MFA STEP 2 */}
      {subView === 'mfa' && pendingMfaUser && (
        <form onSubmit={handleStep2} className="max-w-lg space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">Enter one-time code.</h2>

          <div className="border-[1.5px] border-[#181614] bg-[#F4EFE1] p-4 font-mono text-xs text-[#181614] space-y-1">
            <p className="font-bold">
              Signing in as {pendingMfaUser.fullName} ({pendingMfaUser.role})
            </p>
            <p className="text-[#4D473F] leading-relaxed">
              Second verification via <strong>{pendingMfaUser.mfaMethod}</strong> is required and cannot be bypassed. Enter any 6-digit code (e.g.{' '}
              <span className="font-bold text-[#181614]">482910</span>).
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="mfa-code"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
            >
              6-DIGIT ONE-TIME CODE
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="mfa-code"
                type="text"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-44 border-[1.5px] border-[#181614] bg-[#FBF9F2] px-4 py-2.5 font-mono text-lg font-bold tracking-[0.35em] text-center tabular-nums focus:outline-none focus:border-[#1E4D9B]"
              />
              <button
                type="button"
                onClick={() => setMfaCode('482910')}
                className="px-3.5 py-2.5 border border-[#181614] bg-[#F4EFE1] hover:bg-[#181614] hover:text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                FILL SAMPLE CODE
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                cancelPendingMfa();
                setSubView('login');
              }}
              className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
            >
              ← Use another account
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              VERIFY &amp; SIGN IN →
            </button>
          </div>
        </form>
      )}

      {/* FIRST SIGN-IN AUTHENTICATOR ENROLLMENT */}
      {subView === 'enroll' && (
        <form onSubmit={handleEnroll} className="max-w-xl space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">
            First sign-in? Set up verification.
          </h2>

          <div className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-4 font-mono text-xs text-[#7D1A14] space-y-1">
            <p className="font-bold uppercase tracking-wider text-[#C4251C]">
              NO ACCESS BEFORE ENROLLMENT
            </p>
            <p>
              Administrators and newly activated staff must finish enrolling an authenticator app before entering any logbook.
            </p>
          </div>

          <ol className="border-[1.5px] border-[#181614] bg-[#F4EFE1]/65 p-5 space-y-3 font-mono text-xs text-[#181614]">
            <li>
              <strong>1.</strong> Open an authenticator app on your work device (Google Authenticator, Aegis, or Microsoft Authenticator).
            </li>
            <li>
              <strong>2.</strong> Add this time-based (TOTP) setup key:
              <div className="mt-2 border border-[#181614] bg-[#FBF9F2] p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#5C554B]">
                    SETUP KEY
                  </span>
                  <span className="font-mono text-sm font-bold tracking-wider">
                    {showKey ? SAMPLE_SETUP_KEY : '•••• •••• •••• •PXP'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    className="px-2.5 py-1 border border-[#181614] text-[11px] font-bold uppercase hover:bg-[#F4EFE1] cursor-pointer"
                  >
                    {showKey ? 'HIDE' : 'REVEAL'}
                  </button>
                  <button
                    type="button"
                    onClick={copySetupKey}
                    className="px-2.5 py-1 border border-[#181614] text-[11px] font-bold uppercase hover:bg-[#181614] hover:text-[#FBF9F2] cursor-pointer"
                  >
                    {keyCopied ? 'COPIED' : 'COPY'}
                  </button>
                </div>
              </div>
            </li>
            <li>
              <strong>3.</strong> Confirm the 6-digit code generated by your app below.
            </li>
          </ol>

          <div className="space-y-1.5">
            <label
              htmlFor="enroll-code"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
            >
              6-DIGIT AUTHENTICATOR CODE
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="enroll-code"
                type="text"
                maxLength={6}
                value={enrollCode}
                onChange={(e) => setEnrollCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-44 border-[1.5px] border-[#181614] bg-[#FBF9F2] px-4 py-2 font-mono text-base font-bold tracking-[0.35em] text-center tabular-nums focus:outline-none focus:border-[#1E4D9B]"
              />
              <button
                type="button"
                onClick={() => setEnrollCode('731904')}
                className="px-3.5 py-2 border border-[#181614] bg-[#F4EFE1] hover:bg-[#181614] hover:text-[#FBF9F2] font-mono text-xs font-bold uppercase cursor-pointer"
              >
                FILL SAMPLE CODE
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                cancelPendingMfa();
                setErrorMsg('');
                setSubView('login');
              }}
              className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
            >
              ← Back to sign-in
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              CONFIRM AUTHENTICATOR →
            </button>
          </div>
        </form>
      )}

      {/* FORGOT PASSWORD */}
      {subView === 'forgot' && (
        <form onSubmit={handleForgotSubmit} className="max-w-lg space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">Forgot your password?</h2>
          <p className="font-mono text-xs text-[#4D473F] leading-relaxed">
            Enter your work email address. If an active account matches, a single-use reset link valid for 1 hour will be prepared.
          </p>

          <div className="space-y-1">
            <label
              htmlFor="forgot-email"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
            >
              WORK EMAIL
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="name@barangay.gov.ph"
              className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none focus:border-[#1E4D9B]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setSubView('login');
              }}
              className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
            >
              ← Back to sign-in
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              SEND RESET LINK →
            </button>
          </div>
        </form>
      )}

      {/* NEUTRAL RESET CONFIRMATION */}
      {subView === 'forgot-sent' && (
        <div className="max-w-xl space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">Check your email.</h2>
          <div className="border-[1.5px] border-[#181614] bg-[#F4EFE1] p-4 font-mono text-xs text-[#181614] space-y-2 leading-relaxed">
            <p className="font-bold uppercase tracking-wider">RESET INSTRUCTIONS PREPARED</p>
            <p>
              If <span className="font-bold">{forgotEmail}</span> belongs to an active SAGIP staff account, a single-use reset link valid for 1 hour has been sent.
            </p>
            <p className="text-[#5C554B]">
              No account existence or role details are disclosed on this screen.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setSubView('login')}
              className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
            >
              ← Back to sign-in
            </button>
            <button
              type="button"
              onClick={() => {
                setResetToken('SAGIP-RESET-2026');
                setErrorMsg('');
                setSubView('reset');
              }}
              className="px-5 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              CHOOSE NEW PASSWORD →
            </button>
          </div>
        </div>
      )}

      {/* CHOOSE NEW PASSWORD */}
      {subView === 'reset' && (
        <form onSubmit={handleResetSubmit} className="max-w-lg space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">Choose a new password.</h2>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="reset-token"
                className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
              >
                SINGLE-USE RESET TOKEN
              </label>
              <button
                type="button"
                onClick={() =>
                  setResetToken((prev) =>
                    prev === 'EXPIRED' ? 'SAGIP-RESET-2026' : 'EXPIRED'
                  )
                }
                className="font-mono text-[11px] text-[#C4251C] underline underline-offset-4 cursor-pointer"
              >
                {resetToken === 'EXPIRED' ? 'Use valid token' : 'Simulate expired link'}
              </button>
            </div>
            <input
              id="reset-token"
              type="text"
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none focus:border-[#1E4D9B]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="reset-new-pw"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
            >
              NEW PASSWORD (MIN. 8 CHARACTERS)
            </label>
            <input
              id="reset-new-pw"
              type="password"
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none focus:border-[#1E4D9B]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="reset-confirm-pw"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
            >
              CONFIRM NEW PASSWORD
            </label>
            <input
              id="reset-confirm-pw"
              type="password"
              value={resetConfirm}
              onChange={(e) => setResetConfirm(e.target.value)}
              className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none focus:border-[#1E4D9B]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setSubView('login');
              }}
              className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
            >
              ← Back to sign-in
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              SAVE NEW PASSWORD →
            </button>
          </div>
        </form>
      )}

      {/* EXPIRED / USED LINK */}
      {subView === 'reset-expired' && (
        <div className="max-w-xl space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">
            This link is no longer valid.
          </h2>
          <div className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-4 font-mono text-xs text-[#7D1A14] space-y-1">
            <p className="font-bold uppercase tracking-wider text-[#C4251C]">
              SINGLE-USE RESET LINK REJECTED
            </p>
            <p>
              This password reset link has expired or has already been used. Request a fresh link to reset your password safely.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setResetToken('SAGIP-RESET-2026');
                setSubView('forgot');
              }}
              className="px-5 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              REQUEST NEW LINK
            </button>
            <button
              type="button"
              onClick={() => setSubView('login')}
              className="px-4 py-2.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#F4EFE1] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              BACK TO SIGN-IN
            </button>
          </div>
        </div>
      )}

      {/* PASSWORD UPDATED */}
      {subView === 'reset-done' && (
        <div className="max-w-xl space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">Password updated.</h2>
          <div className="border-[1.5px] border-[#181614] bg-[#F4EFE1] p-4 font-mono text-xs text-[#181614] leading-relaxed">
            Your staff password has been updated and recorded in the security audit log. Sign in with your work email, new password, and 6-digit verification code.
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setSubView('login');
            }}
            className="px-6 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            RETURN TO SIGN-IN →
          </button>
        </div>
      )}

      {/* COMPLETE INVITATION SETUP */}
      {subView === 'setup' && (
        <form onSubmit={handleCompleteSetup} className="max-w-lg space-y-5">
          <h2 className="font-typewriter text-2xl text-[#181614]">Complete account setup.</h2>
          <p className="font-mono text-xs text-[#4D473F] leading-relaxed">
            Paste the one-time setup token provided by your administrator (e.g.{' '}
            <strong className="text-[#181614]">SAGIP-INVITE-0912</strong> for Josefa Lim), set your password, and enroll your authenticator app.
          </p>

          <div className="space-y-1">
            <label
              htmlFor="setup-token"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
            >
              ONE-TIME SETUP TOKEN
            </label>
            <input
              id="setup-token"
              type="text"
              value={setupTokenInput}
              onChange={(e) => setSetupTokenInput(e.target.value)}
              placeholder="SAGIP-INVITE-0912"
              className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none focus:border-[#1E4D9B]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-pass"
              className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
            >
              CHOOSE PASSWORD (MIN. 8 CHARACTERS)
            </label>
            <input
              id="new-pass"
              type="password"
              value={setupPassword}
              onChange={(e) => setSetupPassword(e.target.value)}
              className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none focus:border-[#1E4D9B]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => {
                setSubView('login');
                setErrorMsg('');
              }}
              className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
            >
              ← Back to sign-in
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              ACTIVATE &amp; ENROLL →
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
