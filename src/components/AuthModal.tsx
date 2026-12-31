import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  ensureSupabaseClient,
  formatAuthErrorMessage,
  requestPasswordResetEmail,
  signInWithEmail,
  signUpWithEmail,
} from '../services/supabaseClient';
import {
  mobileModalOpacityVariants,
  modalBackdropVariants,
  modalPanelVariants,
  reducedMotionVariants,
  useCinematicMotion,
} from '../utils/motionSystem';
import {
  X,
  Film,
  Mail,
  Lock,
  User as UserIcon,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Eye,
  EyeOff,
  ArrowLeft,
  KeyRound,
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  supabaseConfigured: boolean;
  securityWarning?: string | null;
  initialMode?: 'signin' | 'signup' | 'forgot_password';
  reason?: string;
  initialEmail?: string;
  initialSuccessNotice?: string | null;
  onSupabaseReconnected?: (configured: boolean, warning: string | null) => void;
  onAuthSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  supabaseConfigured,
  securityWarning,
  initialMode = 'signin',
  reason,
  initialEmail = '',
  initialSuccessNotice = null,
  onSupabaseReconnected,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot_password'>(
    initialMode
  );
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(initialSuccessNotice);
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg(null);
      setSuccessMsg(initialSuccessNotice || null);
      if (initialEmail) {
        setEmail(initialEmail);
      }
    }
  }, [isOpen, initialMode, initialEmail, initialSuccessNotice]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!supabaseConfigured) {
      const recheck = await ensureSupabaseClient();
      onSupabaseReconnected?.(recheck.configured, recheck.securityWarning);
      if (!recheck.configured) {
        setErrorMsg(
          recheck.securityWarning ||
            securityWarning ||
            'Supabase credentials are not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in AI Studio Secrets.'
        );
        return;
      }
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address (for example, name@example.com).');
      return;
    }

    if (mode !== 'forgot_password') {
      if (!password) {
        setErrorMsg('Please enter your password.');
        return;
      }

      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters long.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'forgot_password') {
        const { error } = await requestPasswordResetEmail(cleanEmail);
        if (error) {
          setErrorMsg(error);
        } else {
          setSuccessMsg(
            `If an account exists for ${cleanEmail}, we've sent a password reset link. Please check your inbox and spam folder.`
          );
        }
      } else if (mode === 'signup') {
        const { user, session, error } = await signUpWithEmail(
          cleanEmail,
          password,
          displayName
        );
        if (error) {
          setErrorMsg(error);
        } else if (user && !session) {
          setMode('signin');
          setEmail(cleanEmail);
          setPassword('');
          setSuccessMsg(
            `Account created for ${cleanEmail}! Please check your email inbox to confirm your address, then sign in below.`
          );
        } else if (session) {
          setPassword('');
          onAuthSuccess?.();
          onClose();
        }
      } else {
        const { session, error } = await signInWithEmail(cleanEmail, password);
        if (error) {
          setErrorMsg(error);
        } else if (session) {
          setPassword('');
          onAuthSuccess?.();
          onClose();
        }
      }
    } catch (err: any) {
      setErrorMsg(formatAuthErrorMessage(err?.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      variants={
        prefersReducedMotion
          ? reducedMotionVariants
          : isMobileViewport
          ? mobileModalOpacityVariants
          : modalBackdropVariants
      }
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-0 z-[70] overflow-y-auto cm-glass-backdrop flex items-center justify-center pt-[calc(var(--cm-safe-top,env(safe-area-inset-top,0px))+1rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] px-4"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <motion.div
        variants={
          prefersReducedMotion
            ? reducedMotionVariants
            : isMobileViewport
            ? mobileModalOpacityVariants
            : modalPanelVariants
        }
        initial="hidden"
        animate="visible"
        exit="exit"
        className="relative z-10 w-full max-w-md cm-glass-panel rounded-2xl overflow-hidden my-auto"
      >
        {/* Top Header */}
        <div className="px-6 pt-6 pb-4 border-b border-[#E5E7EB] dark:border-white/[0.08] cm-glass-subbar flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#E11D2E] to-[#F43F5E] flex items-center justify-center text-white shadow-md shadow-[#E11D2E]/20">
              <Film className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-['Outfit'] text-lg font-bold text-[#111827] dark:text-[#f4f4f5] tracking-tight">
                {mode === 'signin'
                  ? 'Sign In to CineMax'
                  : mode === 'signup'
                  ? 'Create Cinephile Account'
                  : 'Reset Your Password'}
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#a1a1aa]">
                {mode === 'forgot_password'
                  ? 'Receive a secure password recovery link via email'
                  : reason?.trim() ||
                    'Cloud-synced watchlist, favourites & viewing journal'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-2 rounded-lg text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-[#f4f4f5] cm-glass-control"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        {mode !== 'forgot_password' ? (
          <div className="px-6 pt-4">
            <div className="relative grid grid-cols-2 gap-1 p-1 cm-glass-segmented rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`relative z-10 py-2 text-xs rounded-lg border transition-colors ${
                  mode === 'signin'
                    ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
                    : 'border-transparent text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-[#f4f4f5] font-semibold'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`relative z-10 py-2 text-xs rounded-lg border transition-colors ${
                  mode === 'signup'
                    ? 'bg-[#E11D2E] text-white border-[#E11D2E] font-bold shadow-sm'
                    : 'border-transparent text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-[#f4f4f5] font-semibold'
                }`}
              >
                Create Account
              </button>
            </div>
          </div>
        ) : (
          <div className="px-6 pt-4">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E11D2E] dark:text-[#fb7185] hover:text-[#C81827] dark:hover:text-[#fda4af] transition-colors py-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          </div>
        )}

        {/* Configuration Notice if Supabase Env Vars Are Missing */}
        {!supabaseConfigured && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-[#E11D2E]/8 dark:bg-[#E11D2E]/15 border border-[#E11D2E]/30 dark:border-[#E11D2E]/35 text-xs text-[#C81827] dark:text-[#fda4af] space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#E11D2E] dark:text-[#fb7185] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-[#C81827] dark:text-[#fda4af]">
                  {securityWarning ? 'Security Warning' : 'Supabase Connection Not Configured'}
                </p>
                <p className="text-[#C81827]/80 dark:text-[#fecdd3]/85 leading-relaxed">
                  {securityWarning ||
                    'To enable live cloud authentication and PostgreSQL persistence, add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in AI Studio Secrets.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#374151] dark:text-[#d4d4d8]">
                Display Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#6B7280] dark:text-[#a1a1aa] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Alex Rivera"
                  maxLength={80}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm cm-glass-input rounded-xl text-[#111827] dark:text-[#f4f4f5] placeholder:text-[#6B7280] dark:placeholder:text-[#71717a] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#374151] dark:text-[#d4d4d8]">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6B7280] dark:text-[#a1a1aa] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm cm-glass-input rounded-xl text-[#111827] dark:text-[#f4f4f5] placeholder:text-[#6B7280] dark:placeholder:text-[#71717a] focus:outline-none"
              />
            </div>
          </div>

          {mode !== 'forgot_password' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#374151] dark:text-[#d4d4d8]">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B7280] dark:text-[#a1a1aa] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-2.5 text-sm cm-glass-input rounded-xl text-[#111827] dark:text-[#f4f4f5] placeholder:text-[#6B7280] dark:placeholder:text-[#71717a] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-[#f4f4f5] rounded-lg transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {mode === 'signin' ? (
                <div className="flex items-center justify-end pt-1">
                  <button
                    type="button"
                    data-testid="modal-forgot-password-link"
                    onClick={() => {
                      setMode('forgot_password');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-2 -mr-1 rounded-lg text-xs sm:text-[13px] font-semibold text-[#E11D2E] dark:text-[#fb7185] hover:text-[#C81827] dark:hover:text-[#fda4af] hover:bg-[#E11D2E]/8 dark:hover:bg-[#E11D2E]/15 underline-offset-4 hover:underline transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D2E]/60 whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span>Forgot Password?</span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-[#6B7280] dark:text-[#a1a1aa] pt-0.5">
                  Minimum 6 characters · Managed securely by Supabase Auth.
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#F43F5E] hover:from-[#C81827] hover:to-[#B91C1C] disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-[#E11D2E]/20 transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {mode === 'signin'
                    ? 'Signing In...'
                    : mode === 'signup'
                    ? 'Creating Account...'
                    : 'Sending Recovery Link...'}
                </span>
              </>
            ) : (
              <span>
                {mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Password Reset Link'}
              </span>
            )}
          </button>

          {mode === 'forgot_password' && (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className="text-xs text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#C81827] dark:hover:text-[#fb7185] transition-colors py-1"
              >
                Remembered your password?{' '}
                <span className="font-semibold text-[#E11D2E] dark:text-[#fb7185]">
                  Return to Sign In
                </span>
              </button>
            </div>
          )}

          <div className="pt-0.5 text-center">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-[#6B7280] dark:text-[#a1a1aa] hover:text-[#111827] dark:hover:text-[#f4f4f5] transition-colors py-1.5 px-3 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              Continue exploring as Guest
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};
