import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mail, Lock, User } from 'lucide-react';
import {
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const formatAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user') return 'Sign-in popup was closed.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
      return 'Incorrect email or password.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account already exists with this email. Try signing in.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is not enabled in Firebase Console yet. Please use Google Sign-In or enable Email/Password under Authentication → Sign-in method.';
    }
    return err instanceof Error ? err.message : 'Sign-in failed. Please try again.';
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await signInWithGoogle();
      onAuthenticated();
      onClose();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else {
        await registerWithEmail(name, email, password);
      }
      onAuthenticated();
      onClose();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in to Mr. Baker"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#24120B]/50 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-[#FFFDF9] rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#EFE3D6]"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[#66483B] hover:bg-[#F3E9DD] cursor-pointer"
              aria-label="Close sign in"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center mb-5">
              <img
                src="/assets/brand/mr-baker-logo.png"
                alt="Mr. Baker logo"
                className="inline-block w-14 h-14 rounded-full object-cover bg-black border border-[#E9DAC9] mb-3 shadow-sm"
              />
              <h2 className="font-display text-2xl font-semibold text-[#3A2016]">
                {mode === 'login' ? 'Welcome back' : 'Join Mr. Baker'}
              </h2>
              <p className="mt-1 text-xs text-[#66483B]">
                Sign in to save addresses, track orders, and checkout faster.
              </p>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogle}
              className="w-full h-11 rounded-xl border border-[#DFD1C2] bg-white hover:bg-[#FAF4EC] text-[#3A2016] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#EFE3D6]" />
              <span className="text-[11px] text-[#8A7163]">or with email</span>
              <div className="h-px flex-1 bg-[#EFE3D6]" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'register' && (
                <div className="relative">
                  <User className="w-4 h-4 text-[#9C8476] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full h-11 rounded-xl border border-[#E5D5C4] bg-white pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#C81D5E]"
                  />
                </div>
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-[#9C8476] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  maxLength={180}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full h-11 rounded-xl border border-[#E5D5C4] bg-white pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#C81D5E]"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-[#9C8476] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full h-11 rounded-xl border border-[#E5D5C4] bg-white pl-10 pr-3.5 text-sm focus:outline-none focus:border-[#C81D5E]"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-[#A91B4E] leading-relaxed">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#C81D5E] text-white text-sm font-semibold hover:bg-[#A91B4E] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-[#66483B]">
              {mode === 'login' ? 'New to Mr. Baker?' : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setMode(mode === 'login' ? 'register' : 'login');
                }}
                className="font-semibold text-[#C81D5E] hover:underline cursor-pointer"
              >
                {mode === 'login' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
