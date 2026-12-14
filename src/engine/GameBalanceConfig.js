export const CURRENCIES = {
  CREDITS: {
    id: "CREDITS",
    code: "CR",
    name: "Credits",
    persistent: false,
    accent: "emerald",
  },
  GEMS: {
    id: "GEMS",
    code: "GEMS",
    name: "Gems",
    persistent: true,
    accent: "fuchsia",
  },
  QUANTUM_CORES: {
    id: "QUANTUM_CORES",
    code: "CORES",
    name: "Quantum Cores",
    persistent: true,
    accent: "amber",
  },
};

export const FIXED_DIFFICULTY_LEVEL = 7; // Default difficulty for new runs unless overridden by saved meta

export const ECONOMY_RULES = {
  storageKey: "sector_defender_meta_v2",
  startingDifficulty: 5,
  maxDifficulty: 20,
  minCoresToPrestige: 5,
  prestigeDamageBonusPerCore: 0.025, // +2.5% DMG per banked Core
  prestigeCreditBonusPerCore: 0.05, // +5.0% CR per banked Core
  coreCreditDivisor: 140,
  coreCreditExponent: 0.78,
  coresPerClearedRound: 2,
  empCooldownSeconds: 14,
  bonusMeteorRoundInterval: 5,
  bonusMeteorDurationSeconds: 10,
  bonusMeteorCreditMult: 0.62,
  maxSupplyPodsPerRound: 2,
};

export const SHIP_CHASSIS_CONFIG = {
  baseCost: 30,
  costMult: 1.45,
  shieldPerLevel: 20,
  startingCreditsPerLevel: 35,
  tacticalCapBonusPerLevel: 2,
  prestigeCapBonusPerRank: 3,
  baseMaxLevels: {
    fireRate: 45,
    damage: 50,
    turnSpeed: 45,
    shield: 45,
    multiGun: 3,
    missiles: 5,
    patriot: 5,
    tesla: 5,
  },
};

export const TACTICAL_UPGRADES = {
  fireRate: {
    key: "fireRate",
    title: "FIRE RATE",
    currency: "CREDITS",
    baseCost: 65,
    costMult: 1.54,
  },
  damage: {
    key: "damage",
    title: "DAMAGE",
    currency: "CREDITS",
    baseCost: 70,
    costMult: 1.54,
  },
  turnSpeed: {
    key: "turnSpeed",
    title: "TURN SPD",
    currency: "CREDITS",
    baseCost: 55,
    costMult: 1.54,
  },
  shield: {
    key: "shield",
    title: "SHIELD CAP",
    currency: "CREDITS",
    baseCost: 60,
    costMult: 1.54,
    healOnBuy: 45,
  },
};

export const PERM_UPGRADES = {
  chassisArmor: {
    id: "chassisArmor",
    name: "CHASSIS ARMOR",
    desc: "+25 Max Shield / rank",
    currency: "GEMS",
    baseCost: 25,
    costMult: 1.55,
    shieldPerRank: 25,
  },
  startingCr: {
    id: "startingCr",
    name: "WAR CHEST",
    desc: "+50 Start CR / rank",
    currency: "GEMS",
    baseCost: 20,
    costMult: 1.5,
    creditsPerRank: 50,
  },
  gemMagnet: {
    id: "gemMagnet",
    name: "GEM HARVESTER",
    desc: "+10% Round Gems / rank",
    currency: "GEMS",
    baseCost: 35,
    costMult: 1.65,
    gemBonusPerRank: 0.1,
  },
};

export const MARKETPLACE_EXCHANGES = {
  crToGems: {
    id: "crToGems",
    title: "GEM SYNTHESIS",
    desc: "Convert excess run Credits into persistent Gems",
    giveCredits: 750,
    stepCredits: 150,
    costMult: 1.0,
    giveGems: 0,
    stepGems: 0,
    receiveGems: 5,
    receiveCores: 0,
  },
  gemsToCores: {
    id: "gemsToCores",
    title: "CORE CONDENSER",
    desc: "Condense Gems into a Quantum Core",
    giveCredits: 0,
    stepCredits: 0,
    costMult: 1.0,
    giveGems: 110,
    stepGems: 5,
    receiveGems: 0,
    receiveCores: 1,
  },
  comboToCores: {
    id: "comboToCores",
    title: "OVERCLOCK SYNTH",
    desc: "Combine Credits & Gems for Quantum Cores",
    giveCredits: 1000,
    stepCredits: 250,
    costMult: 1.0,
    giveGems: 160,
    stepGems: 10,
    receiveGems: 0,
    receiveCores: 3,
  },
};

export const WEAPON_ARMORY = {
  multiGun: {
    id: "multiGun",
    name: "MULTI-GUN ARRAY",
    desc: "Extra railgun barrels",
    maxRank: 3,
    tiers: [
      { gems: 235, cores: 0, label: "TWIN-2" },
      { gems: 320, cores: 5, label: "QUAD-4" },
      { gems: 520, cores: 15, label: "PENTA-5" },
    ],
  },
  missiles: {
    id: "missiles",
    name: "SEEKER PODS",
    desc: "Cruise-to-boost homing missiles",
    maxRank: 5,
    tiers: [
      { gems: 245, cores: 0, label: "1 POD" },
      { gems: 295, cores: 2, label: "2 PODS" },
      { gems: 380, cores: 8, label: "3 PODS" },
      { gems: 540, cores: 20, label: "4 PODS" },
      { gems: 800, cores: 32, label: "MK-V" },
    ],
  },
  patriot: {
    id: "patriot",
    name: "INTERCEPTOR PODS",
    desc: "Anti-bolt & anti-missile defense",
    maxRank: 5,
    tiers: [
      { gems: 140, cores: 0, label: "1 INT" },
      { gems: 185, cores: 3, label: "2 INT" },
      { gems: 165, cores: 9, label: "3 INT" },
      { gems: 410, cores: 16, label: "4 INT" },
      { gems: 640, cores: 36, label: "5 INT" },
    ],
  },
  tesla: {
    id: "tesla",
    name: "ELECTRIC ARC",
    desc: "Chain lightning arcs",
    maxRank: 5,
    tiers: [
      { gems: 150, cores: 0, label: "1x ARC" },
      { gems: 205, cores: 5, label: "2x ARC" },
      { gems: 400, cores: 15, label: "3x ARC" },
      { gems: 480, cores: 22, label: "4x ARC" },
      { gems: 750, cores: 35, label: "5x ARC" },
    ],
  },
};

export const QUANTUM_TECH = {
  auxMissiles: {
    id: "auxMissiles",
    name: "AUX SEEKER RACK",
    desc: "+1 Seeker & -12% salvo CD / rank",
    currency: "QUANTUM_CORES",
    maxRank: 3,
    baseCost: 25,
    costMult: 4,
  },
  auxPatriot: {
    id: "auxPatriot",
    name: "INTERCEPTOR BATTERY",
    desc: "+2 Interceptor shots / salvo / rank",
    currency: "QUANTUM_CORES",
    maxRank: 3,
    baseCost: 20,
    costMult: 4,
  },
  teslaChain: {
    id: "teslaChain",
    name: "ARC OVERDRIVE",
    desc: "+2 targets & +25px range / rank",
    currency: "QUANTUM_CORES",
    maxRank: 3,
    baseCost: 30,
    costMult: 4,
  },
  autoUpgrader: {
    id: "autoUpgrader",
    name: "AUTO-QUARTERMASTER",
    desc: "Auto-buys affordable upgrades in combat",
    currency: "QUANTUM_CORES",
    maxRank: 1,
    baseCost: 75,
    costMult: 1,
  },
};

export const HULL_PROFILES = {
  VANGUARD: {
    id: "VANGUARD",
    name: "VANGUARD MK-I",
    desc: "Balanced • +10% Fire Rate",
    unlockCost: 0,
    bonuses: {
      multiGun: 0,
      missiles: 0,
      patriot: 0,
      fireRateMult: 1.1,
      shieldMult: 1.0,
    },
  },
  INTERCEPTOR: {
    id: "INTERCEPTOR",
    name: "VIPER INTERCEPTOR",
    desc: "+25% Fire Rate, +1 Seeker, -15% Shield",
    unlockCost: 150,
    bonuses: {
      multiGun: 0,
      missiles: 1,
      patriot: 0,
      fireRateMult: 1.25,
      shieldMult: 0.85,
    },
  },
  AEGIS: {
    id: "AEGIS",
    name: "AEGIS BASTION",
    desc: "+40% Shield, +1 Interceptor, -8% Fire Rate",
    unlockCost: 300,
    bonuses: {
      multiGun: 0,
      missiles: 0,
      patriot: 1,
      fireRateMult: 0.92,
      shieldMult: 1.4,
    },
  },
};

export const DIFFICULTY_LABELS = [
  "CAKEWALK",
  "CADET",
  "RECRUIT",
  "PATROL",
  "VANGUARD",
  "STANDARD",
  "TACTICAL",
  "VETERAN",
  "ELITE",
  "HAZARD",
  "ONSLAUGHT",
  "CRISIS",
  "WARZONE",
  "NIGHTMARE",
  "INFERNO",
  "CATACLYSM",
  "EXTINCTION",
  "APOCALYPSE",
  "OBLIVION",
  "DOOMSDAY",
  "BLOODBATH",
];
