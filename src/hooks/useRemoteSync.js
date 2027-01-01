import { useEffect, useState } from 'react';
import { fetchUserData, saveUserData } from '../utils/supabaseStore';

/**
 * Keeps a value in the user's account.
 *
 * It loads the saved value first, and saves only after that. Saving earlier would replace
 * the account's data with whatever this browser had. If loading fails, nothing is saved.
 *
 * onLoad, load and save must keep the same identity between renders.
 */
export function useRemoteSync(userId, key, value, onLoad, load = fetchUserData, save = saveUserData) {
  const [loadedFor, setLoadedFor] = useState(null);
  const target = userId ? `${userId}:${key}` : null;

  useEffect(() => {
    if (!userId) return;
    let mounted = true;
    load(userId, key)
      .then(remote => {
        if (!mounted) return;
        if (remote != null) onLoad(remote);
        setLoadedFor(target);
      })
      .catch(err => console.warn(`[sync] could not load ${key}:`, err.message));
    return () => { mounted = false; };
  }, [userId, key, target, onLoad, load]);

  useEffect(() => {
    if (!userId || loadedFor !== target) return;
    save(userId, key, value).catch(err => console.warn(`[sync] could not save ${key}:`, err.message));
  }, [userId, key, target, loadedFor, value, save]);
}
