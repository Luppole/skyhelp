import { RECIPE_MAP } from '../data/recipes';

const MAX_ITEMS = 100;
const MAX_QTY = 1_000_000_000;

/** What one item costs: at once from the lowest offer, or with an order at the highest buy order. */
export const unitPrice = (item, how) => (how === 'order' ? item?.sell_price : item?.buy_price) || Infinity;

export const nameOf = (id, items) => RECIPE_MAP[id]?.name ?? items.get(id)?.name ?? id.replace(/_/g, ' ');

const simplify = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Finds an item by its id, its name in the game, or its name on this site. */
export function findItem(text, items) {
  const wanted = simplify(text);
  if (!wanted) return null;
  for (const id of items.keys()) {
    if (simplify(id) === wanted || simplify(nameOf(id, items)) === wanted) return id;
  }
  return null;
}

function parseQty(digits, unit = '') {
  const scale = { k: 1_000, m: 1_000_000 }[unit.toLowerCase()] ?? 1;
  return clampQty(Number(digits.replace(/,/g, '')) * scale);
}

export function clampQty(value) {
  const qty = Math.round(Number(value));
  return qty >= 1 ? Math.min(qty, MAX_QTY) : 1;
}

/** Reads lines such as "64 Enchanted Coal", "Enchanted Coal x64" and "2k coal". */
export function parseList(text, items) {
  const entries = [];
  const unknown = [];
  for (const line of text.split(/\r?\n/).map(part => part.trim()).filter(Boolean)) {
    // The whole line comes first, because some names have a number in them.
    const before = line.match(/^x?\s*([\d,]*\.?\d+)([km]?)\s*x?\s+(.+)$/i);
    const after = line.match(/^(.+?)\s+x?\s*([\d,]*\.?\d+)([km]?)$/i);
    const tries = [
      [line, 1],
      before && [before[3], parseQty(before[1], before[2])],
      after && [after[1], parseQty(after[2], after[3])],
    ].filter(Boolean);
    const found = tries.map(([name, qty]) => ({ id: findItem(name, items), qty })).find(entry => entry.id);
    if (found) entries.push(found);
    else unknown.push(line);
  }
  return { entries, unknown };
}

/** Adds entries to a list. An item that is already there gets a larger quantity. */
export function mergeList(list, entries) {
  const merged = new Map(list.map(entry => [entry.id, entry]));
  for (const { id, qty } of entries) merged.set(id, { id, qty: clampQty((merged.get(id)?.qty ?? 0) + qty) });
  return [...merged.values()].slice(0, MAX_ITEMS);
}

// Item ids have colons and underscores, but never a tilde or a comma.
export const listToText = list => list.map(({ id, qty }) => `${id}~${qty}`).join(',');

export function listFromText(text) {
  const entries = (text ?? '').split(',').map(part => part.match(/^([A-Z0-9_:;-]{1,60})~(\d{1,10})$/)).filter(Boolean);
  return mergeList([], entries.map(([, id, qty]) => ({ id, qty })));
}

/**
 * Finds the cheapest way to get everything on a list.
 *
 * Each item is bought, or crafted when its ingredients cost less. The same choice is made
 * for every ingredient. What has to be bought is added up over the whole list.
 */
export function planShopping(list, items, { how = 'instant', craft = true } = {}) {
  const known = new Map();
  const best = id => {
    if (known.has(id)) return known.get(id);
    const buy = unitPrice(items.get(id), how);
    const recipe = craft ? RECIPE_MAP[id] : null;
    const made = recipe ? recipe.ingredients.reduce((sum, part) => sum + part.count * best(part.id).cost, 0) : Infinity;
    const choice = { buy, cost: Math.min(buy, made), crafted: made < buy };
    known.set(id, choice);
    return choice;
  };

  const buy = new Map();
  const steps = new Map();
  const get = (id, qty) => {
    const { crafted, cost } = best(id);
    if (crafted) {
      for (const part of RECIPE_MAP[id].ingredients) get(part.id, part.count * qty);
      // The ingredients are already in the map, so they come before everything made from them.
      steps.set(id, (steps.get(id) ?? 0) + qty);
    } else if (cost < Infinity) {
      buy.set(id, (buy.get(id) ?? 0) + qty);
    }
  };

  const rows = list.map(({ id, qty }) => {
    const { buy: price, cost, crafted } = best(id);
    get(id, qty);
    return { id, qty, crafted, cost: cost * qty, buyCost: price * qty, available: cost < Infinity };
  });

  const toBuy = [...buy].map(([id, qty]) => {
    const perDay = (items.get(id)?.weekly_volume ?? 0) / 7;
    return { id, qty, price: unitPrice(items.get(id), how), cost: unitPrice(items.get(id), how) * qty, scarce: qty > perDay };
  });
  const sum = (all, pick) => all.reduce((total, one) => total + pick(one), 0);
  const available = rows.filter(row => row.available);

  return {
    rows,
    toBuy: toBuy.sort((a, b) => b.cost - a.cost),
    steps: [...steps].map(([id, qty]) => ({ id, qty })),
    total: sum(available, row => row.cost),
    // Compared only where buying is possible, so an item that nobody sells doesn't count as saved.
    saved: sum(available.filter(row => row.buyCost < Infinity), row => row.buyCost - row.cost),
    missing: rows.filter(row => !row.available).map(row => row.id),
  };
}
