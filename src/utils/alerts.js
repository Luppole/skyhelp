/** Current price of an alert's item, or null when nobody offers it now. */
export function alertPrice(alert, items) {
  const item = items.get(alert.itemId);
  if (!item) return null;
  // sell_price is the highest buy order, and buy_price is the lowest sell offer.
  return (alert.priceType === 'sell' ? item.buy_price : item.sell_price) || null;
}

/**
 * Compares alerts with current prices.
 * An alert fires once when its price crosses the target, and can fire again after the price goes back.
 * Returns the same array when nothing changed, so that it is safe to store the result.
 */
export function checkAlerts(alerts, items) {
  const fired = [];
  let changed = false;

  const next = alerts.map(alert => {
    const currentPrice = alertPrice(alert, items);
    if (currentPrice == null) return alert;
    const triggered = alert.direction === 'below'
      ? currentPrice <= alert.targetPrice
      : currentPrice >= alert.targetPrice;
    if (triggered === Boolean(alert.triggered)) return alert;
    changed = true;
    if (triggered) fired.push({ ...alert, currentPrice });
    return { ...alert, triggered };
  });

  return { alerts: changed ? next : alerts, fired };
}
