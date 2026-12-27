import React, { useState, useEffect } from 'react';
import {
  buildAndroidDeepLinkFromCurrentUrl,
  clearPasswordRecoveryFlowState,
  completePasswordReset,
  exchangeRecoveryUrlForSession,
  getPasswordRecoveryError,
  isCapacitorNativePlatform,
  validatePasswordPolicy,
} from '../services/supabaseClient';
import {
  Film,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  KeyRound,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  RefreshCw,
} from 'lucide-react';

interface ResetPasswordScreenProps {
  incomingRecoveryUrl?: string | null;
  userEmail?: string | null;
  onResetComplete: (email?: string) => void;
  onRequestNewResetLink: (prefillEmail?: string) => void;
  onCancelToSignIn: () => void;
}

export const ResetPasswordScreen: React.FC<ResetPasswordScreenProps> = ({
  incomingRecoveryUrl,
  userEmail,
  onResetComplete,
  onRequestNewResetLink,
  onCancelToSignIn,
}) => {
  const [verifyingSession, setVerifyingSession] = useState(true);
  const [sessionValid, setSessionValid] = useState(false);
  const [resolvedEmail, setResolvedEmail] = useState<string | null>(
    userEmail || null
  );
  const [linkError, setLinkError] = useState<string | null>(() =>
    getPasswordRecoveryError()
  );

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetSucceeded, setResetSucceeded] = useState(false);
  const [androidDeepLinkHref] = useState<string>(() =>
    buildAndroidDeepLinkFromCurrentUrl()
  );

  const isNativeCap = isCapacitorNativePlatform();
  const isAndroidWebBrowser =
    !isNativeCap &&
    typeof navigator !== 'undefined' &&
    /android/i.test(navigator.userAgent || '');

  useEffect(() => {
    let active = true;
    setVerifyingSession(true);

    exchangeRecoveryUrlForSession(incomingRecoveryUrl || undefined)
      .then(({ session, error }) => {
        if (!active) return;
        if (error || !session) {
          setSessionValid(false);
          setLinkError(
            error ||
              'This password reset link is invalid, has expired, or has already been used. Please request a new password reset link.'
          );
        } else {
          setSessionValid(true);
          setLinkError(null);
          if (session.user?.email) {
            setResolvedEmail(session.user.email);
          }
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setSessionValid(false);
        setLinkError(
          err?.message ||
            'Unable to verify your password recovery session. Please request a new link.'
        );
      })
      .finally(() => {
        if (active) {
          setVerifyingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, [incomingRecoveryUrl]);

  const handleFinishToSignIn = () => {
    clearPasswordRecoveryFlowState();
    onResetComplete(resolvedEmail || userEmail || undefined);
  };

  useEffect(() => {
    if (!resetSucceeded) return;
    const timer = window.setTimeout(() => {
      clearPasswordRecoveryFlowState();
      onResetComplete(resolvedEmail || userEmail || undefined);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [resetSucceeded, resolvedEmail, userEmail, onResetComplete]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || resetSucceeded) return;
    setFormError(null);

    const policy = validatePasswordPolicy(newPassword, confirmPassword);
    if (!policy.valid) {
      setFormError(policy.error);
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await completePasswordReset(
        newPassword,
        confirmPassword
      );
      if (error) {
        setFormError(error);
      } else {
        setNewPassword('');
        setConfirmPassword('');
        setResetSucceeded(true);
      }
    } catch (err: any) {
      setFormError(
        err?.message || 'Could not update your password. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleExitToForgotPassword = () => {
    clearPasswordRecoveryFlowState();
    onRequestNewResetLink(resolvedEmail || userEmail || undefined);
  };

  const handleExitToSignIn = () => {
    clearPasswordRecoveryFlowState();
    onCancelToSignIn();
  };

  const minLengthMet = newPassword.length >= 6;
  const strongLengthMet = newPassword.length >= 8;
  const passwordsMatch =
    newPassword.length > 0 &&
    confirmPassword.length > 0 &&
    newPassword === confirmPassword;

  return (
    <div className="min-h-screen bg-white text-[#111827] flex flex-col justify-between font-['Plus_Jakarta_Sans'] relative overflow-x-hidden">
      {/* Subtle Ambient Cinema Spotlight Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[760px] h-[420px] rounded-full bg-[#E11D2E]/[0.08] blur-[130px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[320px] rounded-full bg-[#E11D2E]/[0.05] blur-[140px]" />
      </div>

      {/* Top Navigation Header (Inset Rounded Liquid Glass Panel) */}
      <header className="sticky top-0 z-30 w-full pt-[max(env(safe-area-inset-top,0px),0.5rem)] sm:pt-2.5 px-3 sm:px-6 lg:px-8">
        <div className="max-w-[1440px] mx-auto cm-glass-nav rounded-[20px] md:rounded-[22px] px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#E11D2E] to-[#F43F5E] flex items-center justify-center text-white shadow-md shadow-[#E11D2E]/20">
              <Film className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="font-['Plus_Jakarta_Sans'] text-xl font-extrabold tracking-tight text-[#111827]">
              Cine<span className="text-[#E11D2E]">Max</span>
            </span>
          </div>

          <button
            type="button"
            onClick={handleExitToSignIn}
            className="cm-glass-control min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#1F2937] hover:text-[#111827] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#E11D2E]" />
            <span>Back to Sign In</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center py-10 px-4 sm:px-6">
        <div className="w-full max-w-md cm-glass-panel rounded-2xl overflow-hidden">
          {/* Card Header */}
          <div className="px-6 pt-6 pb-4 border-b border-[#E5E7EB] cm-glass-subbar">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E11D2E]/11 border border-[#E11D2E]/30 flex items-center justify-center text-[#E11D2E] shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-['Outfit'] text-xl font-bold text-[#111827] tracking-tight">
                  Set New Password
                </h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {resolvedEmail
                    ? `Updating password for ${resolvedEmail}`
                    : 'Complete your CineMax account recovery'}
                </p>
              </div>
            </div>
          </div>

          {/* Optional Android App Deep-Link Handoff when opened in Android mobile browser */}
          {isAndroidWebBrowser && !resetSucceeded && (
            <div className="mx-6 mt-4 p-3 rounded-xl cm-glass-surface flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Smartphone className="w-4 h-4 text-[#E11D2E] shrink-0" />
                <span className="text-xs text-[#374151] truncate">
                  Have the CineMax Android app installed?
                </span>
              </div>
              <a
                href={androidDeepLinkHref}
                className="px-2.5 py-1.5 rounded-lg bg-[#E11D2E]/15 hover:bg-[#E11D2E]/23 border border-[#E11D2E]/40 text-[#C81827] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                Open in App
              </a>
            </div>
          )}

          {/* Body States */}
          <div className="p-6">
            {verifyingSession ? (
              <div className="py-10 text-center space-y-3">
                <Loader2 className="w-7 h-7 text-[#E11D2E] animate-spin mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#111827]">
                    Verifying your recovery link…
                  </p>
                  <p className="text-xs text-[#6B7280]">
                    Securing your temporary password reset session with Supabase Auth.
                  </p>
                </div>
              </div>
            ) : resetSucceeded ? (
              <div
                role="status"
                className="py-4 space-y-5 text-center"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-['Outfit'] text-lg font-bold text-[#111827]">
                    Password Updated Successfully
                  </h2>
                  <p className="text-xs text-[#374151] leading-relaxed">
                    Your new CineMax password has been saved. You can now use your new password to sign in on either the{' '}
                    <span className="text-[#111827] font-semibold">CineMax website</span> or the{' '}
                    <span className="text-[#111827] font-semibold">Android app</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleFinishToSignIn}
                  className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#F43F5E] hover:from-[#C81827] hover:to-[#B91C1C] text-white font-bold text-xs shadow-lg shadow-[#E11D2E]/20 transition-all flex items-center justify-center gap-2"
                >
                  <span>Continue to Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : !sessionValid || linkError ? (
              <div className="space-y-5">
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200 space-y-2"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold text-red-200">
                        Recovery Link Expired or Invalid
                      </p>
                      <p className="text-red-200/85 leading-relaxed">
                        {linkError ||
                          'This password reset link has expired, is invalid, or has already been used. For your security, recovery links are single-use.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleExitToForgotPassword}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#F43F5E] hover:from-[#C81827] hover:to-[#B91C1C] text-white font-bold text-xs shadow-lg shadow-[#E11D2E]/20 transition-all flex items-center justify-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Request New Reset Link</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExitToSignIn}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl cm-glass-control text-xs font-semibold text-[#374151] hover:text-[#111827] flex items-center justify-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Return to Sign In</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {formError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200 flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{formError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="reset-new-password"
                    className="block text-xs font-medium text-[#374151]"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={72}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full min-h-[46px] pl-10 pr-11 py-2.5 text-sm cm-glass-input rounded-xl text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={
                        showNewPassword ? 'Hide new password' : 'Show new password'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#6B7280] hover:text-[#111827] rounded-lg transition-colors"
                    >
                      {showNewPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reset-confirm-password"
                    className="block text-xs font-medium text-[#374151]"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={72}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full min-h-[46px] pl-10 pr-11 py-2.5 text-sm cm-glass-input rounded-xl text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? 'Hide confirmation password'
                          : 'Show confirmation password'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#6B7280] hover:text-[#111827] rounded-lg transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Live Password Policy Checklist */}
                <div className="p-3 rounded-xl cm-glass-surface space-y-1.5 text-[11px]">
                  <div className="font-semibold text-[#374151]">
                    Password Requirements
                  </div>
                  <div className="flex items-center justify-between text-[#6B7280]">
                    <span>Minimum 6 characters (8+ recommended)</span>
                    <span
                      className={
                        minLengthMet
                          ? 'text-emerald-700 font-semibold'
                          : 'text-[#6B7280]'
                      }
                    >
                      {strongLengthMet
                        ? 'Strong length ✓'
                        : minLengthMet
                        ? 'Minimum met ✓'
                        : `${newPassword.length}/6`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#6B7280]">
                    <span>Confirmation matches new password</span>
                    <span
                      className={
                        passwordsMatch
                          ? 'text-emerald-700 font-semibold'
                          : 'text-[#6B7280]'
                      }
                    >
                      {passwordsMatch ? 'Matched ✓' : 'Pending'}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#F43F5E] hover:from-[#C81827] hover:to-[#B91C1C] disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-[#E11D2E]/20 transition-all flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Updating Password…</span>
                    </>
                  ) : (
                    <span>Save New Password</span>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Card Footer */}
          <div className="px-6 py-4 bg-[#F3F4F6] border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#6B7280]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Encrypted via Supabase Auth</span>
            </span>
            <span className="font-mono text-[11px] text-[#6B7280]">
              Single-Use Recovery
            </span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[#E5E7EB] bg-white py-5 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B7280]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#374151]">CineMax</span>
            <span>·</span>
            <span>Account Security &amp; Recovery</span>
          </div>
          <div className="font-mono text-[11px] text-[#4B5563] tabular-nums">
            © {new Date().getFullYear()} CineMax. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};
