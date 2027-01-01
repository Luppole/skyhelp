import { describe, expect, test } from 'vitest';
import { FUELS, MINIONS, calcMinionProfit, fuelCostPerDay } from '../src/data/minions';
import { RECIPES, resolveRecipeCost } from '../src/data/recipes';
import { DUNGEON_XP_TABLE, calcBazaarFlip, calcEnchantingROI, skillXpTable, xpToLevel } from '../src/utils/skyblock';

describe('levels', () => {
  test.each([
    ['farming', 111_672_425, 60],
    ['farming', 111_672_424, 59],
    ['fishing', 999_999_999, 50],
    ['foraging', 999_999_999, 57],
    ['runecrafting', 94_450, 25],
    ['social', 272_800, 25],
  ])('%s with %i XP is level %i', (skill, xp, level) => {
    expect(xpToLevel(xp, skillXpTable(skill)).level).toBe(level);
  });

  test('catacombs goes to level 50', () => {
    expect(xpToLevel(569_809_640, DUNGEON_XP_TABLE)).toMatchObject({ level: 50, atMax: true, progress: 100 });
    expect(xpToLevel(51_559_640, DUNGEON_XP_TABLE)).toMatchObject({ level: 40, atMax: false });
  });

  test('shows the progress to the next level', () => {
    expect(xpToLevel(75, skillXpTable('mining'))).toEqual({ level: 1, progress: 20, xpToNext: 100, atMax: false });
  });
});

test('a flip pays the 1.25% tax on the sale', () => {
  expect(calcBazaarFlip(100, 200, 10)).toMatchObject({ profit_per_item: 97.5, total_profit: 975, roi_pct: 97.5 });
});

test('each enchantment level doubles the books', () => {
  expect(calcEnchantingROI(100, 5, 2000)).toMatchObject({ books_needed: 16, total_cost: 1600, profit: 375 });
});

describe('recipes', () => {
  test('ids are unique', () => {
    expect(new Set(RECIPES.map(recipe => recipe.id)).size).toBe(RECIPES.length);
  });

  test('cost goes through every step', () => {
    const { craftCost, buyPrice, shouldCraft } = resolveRecipeCost('ENCHANTED_COAL_BLOCK', 1, { COAL: 2, ENCHANTED_COAL_BLOCK: 60_000 });
    expect(craftCost).toBe(160 * 160 * 2);
    expect(buyPrice).toBe(60_000);
    expect(shouldCraft).toBe(true);
  });
});

describe('minions', () => {
  const cobblestone = MINIONS.find(minion => minion.id === 'COBBLESTONE');
  const fuel = id => FUELS.find(item => item.id === id);

  test('every minion gets faster with its tier', () => {
    for (const { id, delays } of MINIONS) {
      expect(delays.length, id).toBeGreaterThanOrEqual(11);
      expect([...delays].sort((a, b) => b - a), id).toEqual(delays);
    }
  });

  test('two actions make one harvest', () => {
    expect(calcMinionProfit(cobblestone, 12, fuel('none'), 2)).toMatchObject({ actionsPerHour: 600, itemsPerHour: 300, coinsPerHour: 600 });
  });

  test('a catalyst multiplies items without adding speed', () => {
    expect(calcMinionProfit(cobblestone, 12, fuel('catalyst'), 2)).toMatchObject({ actionsPerHour: 600, itemsPerHour: 900 });
  });

  test('fuel costs what it takes to burn all day', () => {
    expect(fuelCostPerDay(fuel('catalyst'), { CATALYST: 1000 })).toBe(8000);
    expect(fuelCostPerDay(fuel('lava'), {})).toBe(0);
    expect(fuelCostPerDay(fuel('catalyst'), {})).toBeNull();
  });
});
