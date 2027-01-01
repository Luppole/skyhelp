import { expect, test } from 'vitest';
import { alertPrice, checkAlerts } from '../src/utils/alerts';

const items = (sell_price, buy_price) => new Map([['COAL', { item_id: 'COAL', sell_price, buy_price }]]);
const alert = { id: 1, itemId: 'COAL', priceType: 'buy', direction: 'below', targetPrice: 10, triggered: false };

test('fires once, and again only after the price goes back', () => {
  const first = checkAlerts([alert], items(9, 20));
  expect(first.fired).toMatchObject([{ id: 1, currentPrice: 9 }]);

  const second = checkAlerts(first.alerts, items(8, 20));
  expect(second.fired).toEqual([]);
  expect(second.alerts).toBe(first.alerts);

  const back = checkAlerts(first.alerts, items(11, 20));
  expect(back.fired).toEqual([]);
  expect(checkAlerts(back.alerts, items(9, 20)).fired).toHaveLength(1);
});

test('buy alerts follow buy orders, and sell alerts follow sell offers', () => {
  expect(alertPrice(alert, items(9, 20))).toBe(9);
  expect(alertPrice({ ...alert, priceType: 'sell' }, items(9, 20))).toBe(20);
});

test('an item that nobody offers does not count as costing 0', () => {
  expect(checkAlerts([alert], items(0, 0)).fired).toEqual([]);
  expect(checkAlerts([alert], new Map()).fired).toEqual([]);
});
