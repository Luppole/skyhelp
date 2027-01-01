import { createContext, useContext } from 'react';

const FALLBACK = { openAuth: () => {}, closeAuth: () => {} };

export const AuthContext = createContext(null);

export function useAuthModal() {
  return useContext(AuthContext) ?? FALLBACK;
}
