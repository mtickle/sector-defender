const STORAGE_KEY = "sector_defender_meta_v2";

export const HULL_PROFILES = {
  VANGUARD: {
    id: "VANGUARD",
    name: "VANGUARD MK-I",
    desc: "Balanced patrol chassis with +10% Fire Rate",
    unlockCost: 0,
    bonuses: {
      multiGun: 0,
      missiles: 0,
      tesla: 0,
      patriot: 0,
      fireRateMult: 1.1,
      shieldMult: 1.0,
    },
  },
  INTERCEPTOR: {
    id: "INTERCEPTOR",
    name: "VIPER INTERCEPTOR",
    desc: "+25% Fire Rate & +1 Seeker Pod tier (-15% Shield)",
    unlockCost: 150,
    bonuses: {
      multiGun: 0,
      missiles: 1,
      tesla: 0,
      patriot: 0,
      fireRateMult: 1.25,
      shieldMult: 0.85,
    },
  },
  AEGIS: {
    id: "AEGIS",
    name: "AEGIS BASTION",
    desc: "+40% Shield Cap & +1 Patriot tier (-8% Fire Rate)",
    unlockCost: 300,
    bonuses: {
      multiGun: 0,
      missiles: 0,
      tesla: 0,
      patriot: 1,
      fireRateMult: 0.92,
      shieldMult: 1.4,
    },
  },
};

export const PERM_UPGRADES = {
  chassisArmor: {
    id: "chassisArmor",
    name: "CHASSIS ARMOR",
    desc: "+25 Base Shield Cap per rank",
    baseCost: 25,
    costMult: 1.55,
  },
  startingCr: {
    id: "startingCr",
    name: "WAR CHEST",
    desc: "+50 Starting CR on new runs per rank",
    baseCost: 20,
    costMult: 1.5,
  },
  gemMagnet: {
    id: "gemMagnet",
    name: "GEM HARVESTER",
    desc: "+10% Round Completion Gems per rank",
    baseCost: 35,
    costMult: 1.65,
  },
};

export const WEAPON_ARMORY = {
  multiGun: {
    id: "multiGun",
    name: "MULTI-GUN ARRAY",
    desc: "Upgrades main railgun barrels (Twin-2 → Quad-4 → Penta-5)",
    maxRank: 3,
    tiers: [
      { gems: 35, cores: 0, label: "TWIN-2" },
      { gems: 120, cores: 3, label: "QUAD-4" },
      { gems: 320, cores: 10, label: "PENTA-5" },
    ],
  },
  missiles: {
    id: "missiles",
    name: "SEEKER PODS",
    desc: "Launches two-stage cruise-to-boost homing missiles",
    maxRank: 5,
    tiers: [
      { gems: 45, cores: 0, label: "1 POD" },
      { gems: 95, cores: 0, label: "2 PODS" },
      { gems: 180, cores: 4, label: "3 PODS" },
      { gems: 340, cores: 10, label: "4 PODS" },
      { gems: 600, cores: 22, label: "MK-V" },
    ],
  },
  patriot: {
    id: "patriot",
    name: "PATRIOT INTERCEPTORS",
    desc: "Fires high-velocity anti-ballistic missiles at enemy bolts",
    maxRank: 5,
    tiers: [
      { gems: 40, cores: 0, label: "1 INT" },
      { gems: 85, cores: 0, label: "2 INT" },
      { gems: 165, cores: 3, label: "3 INT" },
      { gems: 310, cores: 8, label: "4 INT" },
      { gems: 540, cores: 18, label: "5 INT" },
    ],
  },
  tesla: {
    id: "tesla",
    name: "TESLA ARC COIL",
    desc: "Discharges close-range chain lightning that slows targets",
    maxRank: 5,
    tiers: [
      { gems: 50, cores: 0, label: "1x ARC" },
      { gems: 105, cores: 0, label: "2x ARC" },
      { gems: 200, cores: 5, label: "3x ARC" },
      { gems: 380, cores: 12, label: "4x ARC" },
      { gems: 650, cores: 25, label: "5x ARC" },
    ],
  },
};

export const QUANTUM_TECH = {
  auxMissiles: {
    id: "auxMissiles",
    name: "AUX SEEKER RACK",
    desc: "+1 Seeker Pod & -12% salvo cooldown per rank",
    maxRank: 3,
    baseCost: 25,
    costMult: 4,
  },
  auxPatriot: {
    id: "auxPatriot",
    name: "PATRIOT BATTERY",
    desc: "+2 Patriot anti-bolt interceptors per salvo",
    maxRank: 3,
    baseCost: 20,
    costMult: 4,
  },
  teslaChain: {
    id: "teslaChain",
    name: "TESLA OVERDRIVE",
    desc: "+2 Tesla chain targets & +25px arc range",
    maxRank: 3,
    baseCost: 30,
    costMult: 4,
  },
  autoUpgrader: {
    id: "autoUpgrader",
    name: "AUTO-QUARTERMASTER",
    desc: "Auto-buys affordable in-round chassis upgrades during combat",
    maxRank: 1,
    baseCost: 75,
    costMult: 1,
  },
};

export function resetMeta() {
  localStorage.removeItem(STORAGE_KEY);
  return loadMeta();
}

export function createEmptyKillLedger() {
  return {
    ASTEROID: 0,
    COMET: 0,
    MINE: 0,
    PIRATE: 0,
    SALVAGE: 0,
    SUPPLY_POD: 0,
    MIRV_CARRIER: 0,
    DART: 0,
    DREADNOUGHT: 0,
  };
}

export function defaultMeta() {
  return {
    gems: 0,
    shipLevel: 1,
    highestRound: 1,
    difficulty: 5,
    selectedHull: "VANGUARD",
    unlockedHulls: ["VANGUARD"],
    quantumCores: 0,
    prestigeCount: 0,
    autoBuyEnabled: true,
    permanentUpgrades: {
      chassisArmor: 0,
      startingCr: 0,
      gemMagnet: 0,
    },
    weaponLevels: {
      multiGun: 0,
      missiles: 0,
      patriot: 0,
      tesla: 0,
    },
    quantumTech: {
      auxMissiles: 0,
      auxPatriot: 0,
      teslaChain: 0,
      autoUpgrader: 0,
    },
    lifetimeKillsByKind: createEmptyKillLedger(),
  };
}

export function loadMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw);
    const base = defaultMeta();
    return {
      ...base,
      ...parsed,
      unlockedHulls: Array.isArray(parsed.unlockedHulls)
        ? parsed.unlockedHulls
        : ["VANGUARD"],
      permanentUpgrades: {
        ...base.permanentUpgrades,
        ...(parsed.permanentUpgrades || {}),
      },
      weaponLevels: {
        ...base.weaponLevels,
        ...(parsed.weaponLevels || {}),
      },
      quantumTech: {
        ...base.quantumTech,
        ...(parsed.quantumTech || {}),
      },
      lifetimeKillsByKind: {
        ...createEmptyKillLedger(),
        ...(parsed.lifetimeKillsByKind || {}),
      },
    };
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(nextMeta) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextMeta));
  } catch {
    // Ignore storage quota errors
  }
  return nextMeta;
}

export function getShipLevelUpCost(shipLevel = 1) {
  return Math.round(30 * Math.pow(1.45, Math.max(0, shipLevel - 1)));
}

export function getPermUpgradeCost(key, rank = 0) {
  const spec = PERM_UPGRADES[key];
  if (!spec) return 999999;
  return Math.round(spec.baseCost * Math.pow(spec.costMult, rank));
}

export function getWeaponUpgradeCost(key, currentRank = 0) {
  const spec = WEAPON_ARMORY[key];
  if (!spec || currentRank >= spec.maxRank) {
    return { gems: Infinity, cores: Infinity, label: "MAX" };
  }
  return spec.tiers[currentRank];
}

export function getQuantumTechCost(key, currentRank = 0) {
  const spec = QUANTUM_TECH[key];
  if (!spec || currentRank >= spec.maxRank) return Infinity;
  return Math.round(spec.baseCost * Math.pow(spec.costMult, currentRank));
}

export function getPrestigeMultipliers(quantumCores = 0) {
  const cores = Math.max(0, Number(quantumCores) || 0);
  return {
    damageMult: 1 + cores * 0.025,
    creditMult: 1 + cores * 0.05,
  };
}

export function getDifficultyTuning(rawLevel = 5) {
  const level = Math.max(0, Math.min(20, Math.round(Number(rawLevel) || 0)));

  const labels = [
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

  const delta = level - 5;

  return {
    level,
    label: labels[level] || "STANDARD",
    hpMult: +(delta < 0 ? 1 + delta * 0.12 : 1 + delta * 0.22).toFixed(2),
    speedMult: +(delta < 0 ? 1 + delta * 0.06 : 1 + delta * 0.065).toFixed(2),
    damageTakenMult: +(delta < 0 ? 1 + delta * 0.14 : 1 + delta * 0.24).toFixed(
      2
    ),
    spawnIntervalMult: +(
      delta < 0 ? 1 - delta * 0.14 : Math.max(0.32, 1 - delta * 0.045)
    ).toFixed(2),
    enemyFireCooldownMult: +(
      delta < 0 ? 1 - delta * 0.15 : Math.max(0.35, 1 - delta * 0.042)
    ).toFixed(2),
    boltSpeedMult: +(delta < 0 ? 1 + delta * 0.06 : 1 + delta * 0.055).toFixed(
      2
    ),
    clusterBonus: level >= 16 ? 2 : level >= 10 ? 1 : 0,
    gemBonusMult: +(delta < 0 ? 1 + delta * 0.1 : 1 + delta * 0.18).toFixed(2),
  };
}
