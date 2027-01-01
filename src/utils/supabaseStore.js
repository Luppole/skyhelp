import { supabase, supabaseEnabled } from './supabase';

const isMissingTable = error => error.code === '42P01' || error.code === 'PGRST205';

/** Returns the saved value, or null when there is none. Throws when it cannot be read. */
export async function fetchUserData(userId, key) {
  if (!supabaseEnabled || !supabase || !userId) return null;
  const { data, error } = await supabase
    .from('user_data')
    .select('data')
    .eq('user_id', userId)
    .eq('key', key)
    .maybeSingle();
  if (error && !isMissingTable(error)) throw error;
  return data?.data ?? null;
}

export async function saveUserData(userId, key, data) {
  if (!supabaseEnabled || !supabase || !userId) return;
  const { error } = await supabase.from('user_data').upsert(
    { user_id: userId, key, data, updated_at: new Date().toISOString() },
    // Without this, a second save is treated as a duplicate row and refused.
    { onConflict: 'user_id,key' },
  );
  if (error && !isMissingTable(error)) throw error;
}

export async function fetchPortfolio(userId) {
  if (!supabaseEnabled || !supabase || !userId) return null;
  const { data, error } = await supabase
    .from('user_portfolios').select('data').eq('user_id', userId).maybeSingle();
  if (error && !isMissingTable(error)) throw error;
  return data?.data ?? null;
}

export async function savePortfolio(userId, _key, items) {
  if (!supabaseEnabled || !supabase || !userId) return;
  const { error } = await supabase.from('user_portfolios').upsert(
    { user_id: userId, data: items, updated_at: new Date().toISOString() },
    { onConflict: 'user_id' },
  );
  if (error && !isMissingTable(error)) throw error;
}
