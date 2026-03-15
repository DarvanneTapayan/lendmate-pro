import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HandCoins, Lock, User } from 'lucide-react';
import { motion } from 'motion/react';

import { useFirebase } from '../context/FirebaseContext';

export default function Login() {
  const { login, loginWithRedirect, user, loading: authLoading } = useFirebase();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  React.useEffect(() => {
    if (user) navigate('/');
  }, [user, navigate]);

  const handleGoogleLogin = async (useRedirect = false) => {
    setLoading(true);
    setError(null);
    try {
      if (useRedirect) {
        await loginWithRedirect();
      } else {
        await login();
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/popup-closed-by-user') {
        setError('The login popup was closed before completion. Please try again.');
      } else if (err.code === 'auth/popup-blocked') {
        setError('The login popup was blocked by your browser. Please allow popups or try the "Alternative Sign In" below.');
      } else if (err.code === 'auth/unauthorized-domain') {
        setError('This domain is not authorized in Firebase Console. Please add this URL to your Authorized Domains in the Firebase Authentication settings.');
      } else if (err.code === 'auth/internal-error') {
        setError('Internal error. This often happens if the browser is blocking cross-origin requests or third-party cookies.');
      } else if (err.code === 'auth/network-request-failed') {
        setError('Network error. Please check your internet connection.');
      } else {
        setError(`Login failed: ${err.code || err.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) return null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-matte-black p-6">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-neon-green/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-neon-green/5 blur-[120px] rounded-full" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-neon-green rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(0,255,136,0.2)] mx-auto mb-6">
            <HandCoins className="text-black w-10 h-10" />
          </div>
          <h1 className="text-3xl font-bold mb-2">Welcome Back</h1>
          <p className="text-gray-400">Admin Login for LendMate Pro</p>
        </div>

        <div className="card">
          <div className="space-y-6">
            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-sm text-center">
                {error}
                {(error.includes('blocked') || error.includes('internal')) && (
                  <div className="mt-2 text-xs text-red-400">
                    Tip: Try the "Alternative Sign In" or open the app in a new tab.
                  </div>
                )}
              </div>
            )}
            
            <p className="text-center text-gray-400 text-sm">
              Please sign in with your Google account to access the lending system.
            </p>

            <div className="space-y-3">
              <button
                onClick={() => handleGoogleLogin(false)}
                disabled={loading}
                className="btn-primary w-full py-4 text-lg flex items-center justify-center gap-3"
              >
                {loading ? (
                  <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <svg className="w-6 h-6" viewBox="0 0 24 24">
                      <path
                        fill="currentColor"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="currentColor"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="currentColor"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                      />
                      <path
                        fill="currentColor"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    Sign in with Google
                  </>
                )}
              </button>

              <button
                onClick={() => handleGoogleLogin(true)}
                disabled={loading}
                className="w-full py-2 text-sm text-gray-400 hover:text-neon-green transition-colors flex items-center justify-center gap-2"
              >
                Alternative Sign In (Redirect)
              </button>
            </div>

            <div className="pt-4 border-t border-white/5">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Troubleshooting</h3>
              <ul className="text-xs text-gray-500 space-y-2 list-disc pl-4">
                <li>Make sure you are not in Incognito/Private mode.</li>
                <li>Ensure third-party cookies are enabled in your browser.</li>
                <li>Try opening the app in a <a href={window.location.href} target="_blank" rel="noopener noreferrer" className="text-neon-green hover:underline">new tab</a>.</li>
                <li>Check if your browser is blocking popups.</li>
              </ul>
            </div>
          </div>
        </div>

        <p className="text-center text-gray-500 mt-8 text-sm">
          &copy; 2026 LendMate Pro. Private System.
        </p>
      </motion.div>
    </div>
  );
}
