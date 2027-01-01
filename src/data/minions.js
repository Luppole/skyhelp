// Minion data for the Minion Profit Calculator, from the item descriptions in the game.

// Speed makes a minion act faster. Output multiplies what it collects.
// Fuels with a bazaarId burn out after some hours, so they cost coins every day.
// The others last forever, so they cost nothing per day once bought.
export const FUELS = [
  { id: 'none',       label: 'No Fuel',              speed: 0,    output: 1 },
  { id: 'coal',       label: 'Coal',                 speed: 0.05, output: 1, bazaarId: 'COAL',               hours: 0.5 },
  { id: 'ench_coal',  label: 'Enchanted Coal',       speed: 0.10, output: 1, bazaarId: 'ENCHANTED_COAL',     hours: 24 },
  { id: 'charcoal',   label: 'Enchanted Charcoal',   speed: 0.20, output: 1, bazaarId: 'ENCHANTED_CHARCOAL', hours: 36 },
  { id: 'lava',       label: 'Enchanted Lava Bucket', speed: 0.25, output: 1 },
  { id: 'magma',      label: 'Magma Bucket',         speed: 0.30, output: 1 },
  { id: 'plasma',     label: 'Plasma Bucket',        speed: 0.35, output: 1 },
  { id: 'hamster',    label: 'Hamster Wheel',        speed: 0.50, output: 1, bazaarId: 'HAMSTER_WHEEL',      hours: 24 },
  { id: 'foul_flesh', label: 'Foul Flesh',           speed: 0.90, output: 1, bazaarId: 'FOUL_FLESH',         hours: 5 },
  { id: 'catalyst',   label: 'Catalyst',             speed: 0,    output: 3, bazaarId: 'CATALYST',           hours: 3 },
  { id: 'hyper',      label: 'Hyper Catalyst',       speed: 0,    output: 4, bazaarId: 'HYPER_CATALYST',     hours: 6 },
];

/** Coins per day to keep a fuel burning. Null when its price is not known. */
export function fuelCostPerDay(fuel, prices) {
  if (!fuel.bazaarId) return 0;
  const price = prices[fuel.bazaarId];
  return price ? price * (24 / fuel.hours) : null;
}

// Each minion: id, name, emoji, category, bazaarId (bazaar product key for price lookup), outputPerAction,
// delays (seconds between actions for each tier)
export const MINIONS = [
  // Farming
  { id: 'SUGAR_CANE',    name: 'Sugar Cane',    emoji: '🌿', category: 'Farming',   bazaarId: 'SUGAR_CANE',    outputPerAction: 1,
    delays: [22, 22, 20, 20, 18, 18, 16, 16, 14.5, 14.5, 12, 9] },
  { id: 'WHEAT',         name: 'Wheat',         emoji: '🌾', category: 'Farming',   bazaarId: 'WHEAT',         outputPerAction: 1,
    delays: [15, 15, 13, 13, 11, 11, 10, 10, 9, 9, 8, 7] },
  { id: 'CARROT',        name: 'Carrot',        emoji: '🥕', category: 'Farming',   bazaarId: 'CARROT_ITEM',   outputPerAction: 1,
    delays: [20, 20, 18, 18, 16, 16, 14, 14, 12, 12, 10, 8] },
  { id: 'POTATO',        name: 'Potato',        emoji: '🥔', category: 'Farming',   bazaarId: 'POTATO_ITEM',   outputPerAction: 1,
    delays: [20, 20, 18, 18, 16, 16, 14, 14, 12, 12, 10, 8] },
  { id: 'MELON',         name: 'Melon',         emoji: '🍉', category: 'Farming',   bazaarId: 'MELON',         outputPerAction: 1,
    delays: [24, 24, 22.5, 22.5, 21, 21, 18.5, 18.5, 16, 16, 13, 10] },
  { id: 'PUMPKIN',       name: 'Pumpkin',       emoji: '🎃', category: 'Farming',   bazaarId: 'PUMPKIN',       outputPerAction: 1,
    delays: [32, 32, 30, 30, 27, 27, 24, 24, 20, 20, 16, 12] },
  { id: 'CACTUS',        name: 'Cactus',        emoji: '🌵', category: 'Farming',   bazaarId: 'CACTUS',        outputPerAction: 1,
    delays: [27, 27, 25, 25, 23, 23, 21, 21, 18, 18, 15, 12] },
  { id: 'MUSHROOM',      name: 'Mushroom',      emoji: '🍄', category: 'Farming',   bazaarId: 'BROWN_MUSHROOM',outputPerAction: 1,
    delays: [30, 30, 28, 28, 26, 26, 23, 23, 20, 20, 16, 12] },
  { id: 'COCOA',         name: 'Cocoa Beans',   emoji: '🍫', category: 'Farming',   bazaarId: 'INK_SACK:3',    outputPerAction: 1,
    delays: [27, 27, 25, 25, 23, 23, 21, 21, 18, 18, 15, 12] },
  // Mining
  { id: 'COBBLESTONE',   name: 'Cobblestone',   emoji: '🪨', category: 'Mining',    bazaarId: 'COBBLESTONE',   outputPerAction: 1,
    delays: [14, 14, 12, 12, 10, 10, 9, 9, 8, 8, 7, 6] },
  { id: 'COAL',          name: 'Coal',          emoji: '⚫', category: 'Mining',    bazaarId: 'COAL',          outputPerAction: 1,
    delays: [15, 15, 13, 13, 12, 12, 10, 10, 9, 9, 7, 6] },
  { id: 'IRON',          name: 'Iron',          emoji: '⚙️', category: 'Mining',    bazaarId: 'IRON_INGOT',    outputPerAction: 1,
    delays: [17, 17, 15, 15, 14, 14, 12, 12, 10, 10, 8, 7] },
  { id: 'GOLD',          name: 'Gold',          emoji: '🟡', category: 'Mining',    bazaarId: 'GOLD_INGOT',    outputPerAction: 1,
    delays: [22, 22, 20, 20, 18, 18, 16, 16, 14, 14, 11, 9] },
  { id: 'DIAMOND',       name: 'Diamond',       emoji: '💎', category: 'Mining',    bazaarId: 'DIAMOND',       outputPerAction: 1,
    delays: [29, 29, 27, 27, 25, 25, 22, 22, 19, 19, 15, 12] },
  { id: 'EMERALD',       name: 'Emerald',       emoji: '🟢', category: 'Mining',    bazaarId: 'EMERALD',       outputPerAction: 1,
    delays: [28, 28, 26, 26, 24, 24, 21, 21, 18, 18, 14, 12] },
  { id: 'REDSTONE',      name: 'Redstone',      emoji: '🔴', category: 'Mining',    bazaarId: 'REDSTONE',      outputPerAction: 1,
    delays: [29, 29, 27, 27, 25, 25, 23, 23, 21, 21, 18, 16] },
  { id: 'LAPIS',         name: 'Lapis Lazuli',  emoji: '🔵', category: 'Mining',    bazaarId: 'INK_SACK:4',    outputPerAction: 1,
    delays: [29, 29, 27, 27, 25, 25, 23, 23, 21, 21, 18, 16] },
  { id: 'GLOWSTONE',     name: 'Glowstone',     emoji: '✨', category: 'Mining',    bazaarId: 'GLOWSTONE_DUST',outputPerAction: 1,
    delays: [25, 25, 23, 23, 21, 21, 19, 19, 16, 16, 13, 11] },
  { id: 'QUARTZ',        name: 'Nether Quartz', emoji: '🪨', category: 'Mining',    bazaarId: 'QUARTZ',        outputPerAction: 1,
    delays: [22.5, 22.5, 21, 21, 19, 19, 17, 17, 14.5, 14.5, 11.5, 10] },
  { id: 'SNOW',          name: 'Snow',          emoji: '❄️', category: 'Mining',    bazaarId: 'SNOW_BALL',     outputPerAction: 2,
    delays: [13, 13, 12, 12, 11, 11, 9.5, 9.5, 8, 8, 6.5, 5.8] },
  { id: 'ICE',           name: 'Ice',           emoji: '🧊', category: 'Mining',    bazaarId: 'ICE',           outputPerAction: 1,
    delays: [14, 14, 12, 12, 10, 10, 9, 9, 8, 8, 7, 6] },
  { id: 'CLAY',          name: 'Clay',          emoji: '🧱', category: 'Mining',    bazaarId: 'CLAY_BALL',     outputPerAction: 1,
    delays: [32, 32, 30, 30, 27.5, 27.5, 24, 24, 20, 20, 16, 14] },
  // Foraging
  { id: 'OAK',           name: 'Oak Wood',      emoji: '🌳', category: 'Foraging',  bazaarId: 'LOG',       outputPerAction: 1,
    delays: [48, 48, 45, 45, 42, 42, 38, 38, 33, 33, 27, 23] },
  { id: 'BIRCH',         name: 'Birch Wood',    emoji: '🌲', category: 'Foraging',  bazaarId: 'LOG:2',     outputPerAction: 1,
    delays: [48, 48, 45, 45, 42, 42, 38, 38, 33, 33, 27, 23] },
  { id: 'SPRUCE',        name: 'Spruce Wood',   emoji: '🌲', category: 'Foraging',  bazaarId: 'LOG:1',    outputPerAction: 1,
    delays: [48, 48, 45, 45, 42, 42, 38, 38, 33, 33, 27, 23] },
  { id: 'DARK_OAK',      name: 'Dark Oak Wood', emoji: '🌳', category: 'Foraging',  bazaarId: 'LOG_2:1',  outputPerAction: 1,
    delays: [48, 48, 45, 45, 42, 42, 38, 38, 33, 33, 27, 23] },
  // Animals
  { id: 'CHICKEN',       name: 'Chicken',       emoji: '🐔', category: 'Animals',   bazaarId: 'RAW_CHICKEN',   outputPerAction: 1,
    delays: [26, 26, 24, 24, 22, 22, 20, 20, 18, 18, 15, 12] },
  { id: 'COW',           name: 'Cow',           emoji: '🐄', category: 'Animals',   bazaarId: 'LEATHER',       outputPerAction: 1,
    delays: [26, 26, 24, 24, 22, 22, 20, 20, 17, 17, 13, 10] },
  { id: 'SHEEP',         name: 'Sheep',         emoji: '🐑', category: 'Animals',   bazaarId: 'WOOL',          outputPerAction: 1,
    delays: [24, 24, 22, 22, 20, 20, 18, 18, 16, 16, 12, 9] },
  { id: 'RABBIT',        name: 'Rabbit',        emoji: '🐇', category: 'Animals',   bazaarId: 'RABBIT',    outputPerAction: 1,
    delays: [26, 26, 24, 24, 22, 22, 20, 20, 17, 17, 13, 10] },
  // Combat
  { id: 'GHAST',         name: 'Ghast',         emoji: '👻', category: 'Combat',    bazaarId: 'GHAST_TEAR',    outputPerAction: 1,
    delays: [50, 50, 47, 47, 44, 44, 41, 41, 38, 38, 32, 30] },
  { id: 'SKELETON',      name: 'Skeleton',      emoji: '💀', category: 'Combat',    bazaarId: 'BONE',          outputPerAction: 2,
    delays: [26, 26, 24, 24, 22, 22, 20, 20, 17, 17, 13] },
  { id: 'SPIDER',        name: 'Spider',        emoji: '🕷️', category: 'Combat',    bazaarId: 'STRING',        outputPerAction: 1,
    delays: [26, 26, 24, 24, 22, 22, 20, 20, 17, 17, 13] },
  { id: 'ZOMBIE',        name: 'Zombie',        emoji: '🧟', category: 'Combat',    bazaarId: 'ROTTEN_FLESH',  outputPerAction: 1,
    delays: [26, 26, 24, 24, 22, 22, 20, 20, 17, 17, 13] },
  { id: 'BLAZE',         name: 'Blaze',         emoji: '🔥', category: 'Combat',    bazaarId: 'BLAZE_ROD',     outputPerAction: 1,
    delays: [33, 33, 31, 31, 28.5, 28.5, 25, 25, 21, 21, 16.5, 15] },
  { id: 'ENDERMAN',      name: 'Enderman',      emoji: '👾', category: 'Combat',    bazaarId: 'ENDER_PEARL',   outputPerAction: 1,
    delays: [32, 32, 30, 30, 28, 28, 25, 25, 22, 22, 18] },
];

export const MINION_CATEGORIES = ['All', 'Farming', 'Mining', 'Foraging', 'Animals', 'Combat'];

/**
 * Estimates what a minion earns.
 * A minion needs two actions for each harvest: one to place or spawn, one to collect.
 * @param {Object} minion - from MINIONS
 * @param {number} tier - 1 to minion.delays.length
 * @param {Object} fuel - from FUELS
 * @param {number} itemPrice - coins per item
 * @param {number} fuelCost - coins per day, from fuelCostPerDay
 */
export function calcMinionProfit(minion, tier, fuel, itemPrice, fuelCost = 0) {
  const delay          = minion.delays[tier - 1] / (1 + fuel.speed);
  const actionsPerHour = 3600 / delay;
  const itemsPerHour   = (actionsPerHour / 2) * minion.outputPerAction * fuel.output;
  const coinsPerHour   = itemsPerHour * itemPrice;
  const coinsPerDay    = coinsPerHour * 24;
  return {
    actionsPerHour: Math.round(actionsPerHour),
    itemsPerHour:   Math.round(itemsPerHour),
    coinsPerHour:   Math.round(coinsPerHour),
    coinsPerDay:    Math.round(coinsPerDay),
    netPerDay:      Math.round(coinsPerDay - fuelCost),
    effectiveDelay: Math.round(delay * 10) / 10,
  };
}
