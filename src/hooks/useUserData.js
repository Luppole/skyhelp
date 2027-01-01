import { useEffect, useState } from 'react';
import { useSupabaseUser } from './useSupabaseUser';
import { useRemoteSync } from './useRemoteSync';

function loadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** State that is kept in this browser, and in the account of a signed-in user. */
export function useUserData(key, fallback) {
  const storageKey = `sb:${key}`;
  const [value, setValue] = useState(() => loadLocal(storageKey, fallback));
  const { user } = useSupabaseUser();

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(value));
  }, [storageKey, value]);

  useRemoteSync(user?.id, key, value, setValue);

  return [value, setValue];
}
