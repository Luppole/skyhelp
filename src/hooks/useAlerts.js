import { useState, useEffect, useCallback, useMemo } from 'react';
import { alertPrice, checkAlerts } from '../utils/alerts';
import { useRemoteSync } from './useRemoteSync';

const STORAGE_KEY = 'sb-price-alerts';

function loadAlerts() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'); }
  catch { return []; }
}

function notify(alert) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const body = `Price ${alert.direction === 'below' ? 'dropped below' : 'rose above'} ${alert.targetPrice.toLocaleString()} coins (now ${Math.round(alert.currentPrice).toLocaleString()})`;
  try {
    new Notification(`🔔 SkyBlock Alert: ${alert.itemName}`, { body, icon: '/favicon.svg' });
  } catch {
    // Chrome on Android allows notifications only from a service worker.
    navigator.serviceWorker?.getRegistration().then(reg => reg?.showNotification(alert.itemName, { body, icon: '/favicon.svg' }));
  }
}

/**
 * Price alerts, checked each time new bazaar prices arrive.
 * Each alert: { id, itemId, itemName, direction: 'above'|'below', priceType: 'buy'|'sell', targetPrice, triggered }
 */
export function useAlerts(prices, userId) {
  const [alerts, setAlerts] = useState(loadAlerts);
  const [recentlyTriggered, setRecentlyTriggered] = useState([]);

  const items = useMemo(() => new Map((prices?.items ?? []).map(item => [item.item_id, item])), [prices]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  }, [alerts]);

  const applyRemote = useCallback(remote => {
    if (Array.isArray(remote)) setAlerts(remote);
  }, []);
  useRemoteSync(userId, 'price_alerts', alerts, applyRemote);

  useEffect(() => {
    const { alerts: next, fired } = checkAlerts(alerts, items);
    if (next === alerts) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reacts to prices that just arrived
    setAlerts(next);
    if (!fired.length) return;
    const triggeredAt = Date.now();
    setRecentlyTriggered(prev => [...fired.map(alert => ({ ...alert, triggeredAt })), ...prev].slice(0, 10));
    fired.forEach(notify);
  }, [alerts, items]);

  const addAlert = useCallback(alert => {
    setAlerts(prev => [...prev, { id: Date.now(), triggered: false, priceType: 'buy', ...alert }]);
  }, []);

  const removeAlert = useCallback(id => {
    setAlerts(prev => prev.filter(alert => alert.id !== id));
  }, []);

  const requestPermission = useCallback(async () => {
    if ('Notification' in window) await Notification.requestPermission();
  }, []);

  const withPrices = useMemo(
    () => alerts.map(alert => ({ ...alert, currentPrice: alertPrice(alert, items) })),
    [alerts, items],
  );

  return { alerts: withPrices, recentlyTriggered, addAlert, removeAlert, requestPermission };
}
