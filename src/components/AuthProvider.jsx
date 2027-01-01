import { useMemo, useState, useEffect } from 'react';
import AuthModal from './AuthModal';
import { AuthContext } from '../hooks/useAuthModal';
import { supabase, supabaseEnabled } from '../utils/supabase';

export function AuthProvider({ children }) {
  const [open,        setOpen]        = useState(false);
  const [initialMode, setInitialMode] = useState('signin');

  // Detect password-recovery flow: Supabase fires PASSWORD_RECOVERY when
  // the user lands with #access_token=...&type=recovery in the URL hash.
  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        // Strip the token from the URL bar without navigation
        history.replaceState(null, '', window.location.pathname + window.location.search);
        setInitialMode('new-password');
        setOpen(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const value = useMemo(() => ({
    // Buttons pass their click event here, so accept only a mode name.
    openAuth:  (mode) => { setInitialMode(typeof mode === 'string' ? mode : 'signin'); setOpen(true); },
    closeAuth: () => setOpen(false),
  }), []);

  return (
    <AuthContext.Provider value={value}>
      {children}
      {open && (
        <AuthModal
          key={initialMode}
          initialMode={initialMode}
          onClose={() => setOpen(false)}
        />
      )}
    </AuthContext.Provider>
  );
}
