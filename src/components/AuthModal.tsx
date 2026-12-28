import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  formatAuthErrorMessage,
  requestPasswordResetEmail,
  signInWithEmail,
  signUpWithEmail,
  SUPABASE_SCHEMA_SQL,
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
  Copy,
  Check,
  Database,
  ShieldCheck,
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
  onAuthSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  supabaseConfigured,
  securityWarning,
  initialMode = 'signin',
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot_password'>(
    initialMode
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showSqlHelper, setShowSqlHelper] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const { prefersReducedMotion, isMobileViewport } = useCinematicMotion();

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopySql = () => {
    navigator.clipboard?.writeText(SUPABASE_SCHEMA_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!supabaseConfigured) {
      setErrorMsg(
        securityWarning ||
          'Supabase credentials are not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in AI Studio Secrets.'
      );
      return;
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
      className="fixed inset-0 z-[70] overflow-y-auto cm-glass-backdrop flex items-center justify-center p-4"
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
                  : 'Cloud-synced watchlist, favourites & viewing journal'}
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
        </form>

        {/* Footer with SQL Schema & RLS Helper */}
        <div className="px-6 py-4 bg-[#F3F4F6] dark:bg-[#111218] border-t border-[#E5E7EB] dark:border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-[#a1a1aa]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>Protected by PostgreSQL Row Level Security</span>
            </span>
            <button
              type="button"
              onClick={() => setShowSqlHelper((prev) => !prev)}
              className="text-[#E11D2E] dark:text-[#fb7185] hover:text-[#C81827] dark:hover:text-[#fda4af] font-medium flex items-center gap-1"
            >
              <Database className="w-3 h-3" />
              <span>{showSqlHelper ? 'Hide SQL' : 'SQL Schema'}</span>
            </button>
          </div>

          {showSqlHelper && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-[11px] text-[#6B7280] dark:text-[#a1a1aa]">
                <span>Run in Supabase SQL Editor (also saved at supabase/schema.sql):</span>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="px-2 py-1 rounded bg-[#ECEEF2] dark:bg-[#2a2e3d] hover:bg-[#E5E7EB] dark:hover:bg-[#34394c] text-[#111827] dark:text-[#f4f4f5] font-medium flex items-center gap-1"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy SQL</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-36 overflow-y-auto p-2.5 rounded-lg bg-black/80 border border-[#E5E7EB] text-[10px] font-mono text-[#374151] whitespace-pre">
                {SUPABASE_SCHEMA_SQL}
              </pre>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
