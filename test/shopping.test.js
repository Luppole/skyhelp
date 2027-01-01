import { describe, expect, test } from 'vitest';
import { clampQty, listFromText, listToText, mergeList, parseList, planShopping } from '../src/utils/shopping';

const item = (item_id, name, buy_price, sell_price = buy_price, weekly_volume = 7_000_000) =>
  [item_id, { item_id, name, buy_price, sell_price, weekly_volume }];
const items = new Map([
  item('COAL', 'Coal', 2, 1),
  item('ENCHANTED_COAL', 'Enchanted Coal', 400, 100),
  item('ENCHANTED_COAL_BLOCK', 'Enchanted Coal Block', 60_000, 50_000),
  item('INK_SACK:4', 'Ink Sack:4', 3),
  item('BOOSTER_2000', 'Booster 2000', 9),
]);

describe('reading a list', () => {
  test.each([
    ['64 Enchanted Coal', 'ENCHANTED_COAL', 64],
    ['64x enchanted coal', 'ENCHANTED_COAL', 64],
    ['Enchanted Coal x64', 'ENCHANTED_COAL', 64],
    ['enchanted coal 1,500', 'ENCHANTED_COAL', 1500],
    ['2.5k COAL', 'COAL', 2500],
    ['coal', 'COAL', 1],
    ['3 Enchanted Block of Coal', 'ENCHANTED_COAL_BLOCK', 3],
    ['Booster 2000', 'BOOSTER_2000', 1],
    ['5 Booster 2000', 'BOOSTER_2000', 5],
    ['10 INK_SACK:4', 'INK_SACK:4', 10],
  ])('%s', (line, id, qty) => {
    expect(parseList(line, items)).toEqual({ entries: [{ id, qty }], unknown: [] });
  });

  test('names the lines it does not know', () => {
    expect(parseList('2 coal\n\n5 Moon Cheese\n', items)).toEqual({ entries: [{ id: 'COAL', qty: 2 }], unknown: ['5 Moon Cheese'] });
  });

  test('adds up an item that is there twice', () => {
    expect(mergeList([{ id: 'COAL', qty: 2 }], [{ id: 'COAL', qty: 3 }, { id: 'X', qty: 1 }])).toEqual([{ id: 'COAL', qty: 5 }, { id: 'X', qty: 1 }]);
  });

  test('quantities are whole and at least 1', () => {
    expect([clampQty(''), clampQty(-4), clampQty(2.6), clampQty('7'), clampQty(1e15)]).toEqual([1, 1, 3, 7, 1e9]);
  });

  test('goes into a link and back', () => {
    const list = [{ id: 'INK_SACK:4', qty: 10 }, { id: 'COAL', qty: 2 }];
    expect(listFromText(listToText(list))).toEqual(list);
    expect(listFromText('<b>~2,COAL~x,COAL~0,')).toEqual([{ id: 'COAL', qty: 1 }]);
    expect(listFromText(null)).toEqual([]);
  });
});

describe('the cheapest way', () => {
  test('crafts when that costs less, through every step', () => {
    const plan = planShopping([{ id: 'ENCHANTED_COAL_BLOCK', qty: 2 }], items);
    // 160 x 160 coal costs 51,200, a block costs 60,000.
    expect(plan.total).toBe(102_400);
    expect(plan.saved).toBe(17_600);
    expect(plan.toBuy).toMatchObject([{ id: 'COAL', qty: 51_200, cost: 102_400 }]);
    expect(plan.steps).toEqual([{ id: 'ENCHANTED_COAL', qty: 320 }, { id: 'ENCHANTED_COAL_BLOCK', qty: 2 }]);
  });

  test('can buy a step in the middle', () => {
    const plan = planShopping([{ id: 'ENCHANTED_COAL_BLOCK', qty: 1 }], items, { how: 'order' });
    expect(plan.toBuy).toMatchObject([{ id: 'ENCHANTED_COAL', qty: 160, price: 100 }]);
    expect(plan.total).toBe(16_000);
  });

  test('makes an ingredient before all the items that need it', () => {
    const list = [{ id: 'ENCHANTED_COAL', qty: 1 }, { id: 'ENCHANTED_COAL_BLOCK', qty: 1 }];
    for (const order of [list, [...list].reverse()]) {
      const plan = planShopping(order, items);
      expect(plan.steps).toEqual([{ id: 'ENCHANTED_COAL', qty: 161 }, { id: 'ENCHANTED_COAL_BLOCK', qty: 1 }]);
      expect(plan.toBuy).toMatchObject([{ id: 'COAL', qty: 161 * 160 }]);
    }
  });

  test('only buys when crafting is off', () => {
    const plan = planShopping([{ id: 'ENCHANTED_COAL_BLOCK', qty: 1 }], items, { craft: false });
    expect(plan).toMatchObject({ total: 60_000, saved: 0, steps: [] });
  });

  test('an item that nobody sells is missing and not free', () => {
    const empty = new Map([item('COAL', 'Coal', 0)]);
    const plan = planShopping([{ id: 'COAL', qty: 5 }, { id: 'ENCHANTED_COAL', qty: 1 }], empty);
    expect(plan).toMatchObject({ total: 0, saved: 0, toBuy: [], missing: ['COAL', 'ENCHANTED_COAL'] });
  });

  test('marks what the market trades in less than a day', () => {
    const rare = new Map([item('COAL', 'Coal', 1, 1, 70)]);
    expect(planShopping([{ id: 'COAL', qty: 11 }], rare).toBuy[0].scarce).toBe(true);
    expect(planShopping([{ id: 'COAL', qty: 10 }], rare).toBuy[0].scarce).toBe(false);
  });
});
