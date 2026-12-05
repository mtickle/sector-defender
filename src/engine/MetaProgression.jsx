const STORAGE_KEY = "sector_defender_meta_v2";

export function createEmptyKillLedger() {
  return {
    ASTEROID: 0,
    COMET: 0,
    MINE: 0,
    PIRATE: 0,
    SALVAGE: 0,
    MIRV_CARRIER: 0,
    DART: 0,
    DREADNOUGHT: 0,
  };
}

const DEFAULT_META = {
  difficulty: 5, // 0 (Cakewalk) -> 5 (Standard) -> 20 (Bloodbath)
  gems: 0,
  quantumCores: 0,
  prestigeCount: 0,
  shipLevel: 1,
  highestRound: 1,
  selectedHull: "VANGUARD",
  lifetimeKillsByKind: createEmptyKillLedger(),
  permanentUpgrades: {
    startingCr: 0,
    chassisArmor: 0,
    gemMagnet: 0,
  },
};

export const HULL_PROFILES = {
  VANGUARD: {
    id: "VANGUARD",
    name: "VANGUARD MK-I",
    unlockLevel: 1,
    desc: "Balanced railgun & shield platform",
    bonuses: {
      multiGun: 0,
      missiles: 0,
      tesla: 0,
      shieldMult: 1.0,
      fireRateMult: 1.0,
    },
  },
  BROADSIDE: {
    id: "BROADSIDE",
    name: "AEGIS BRAWLER",
    unlockLevel: 3,
    desc: "Starts with Twin Guns + Tesla Coil & +25% Shield",
    bonuses: {
      multiGun: 1,
      missiles: 0,
      tesla: 1,
      shieldMult: 1.25,
      fireRateMult: 0.92,
    },
  },
  CARRIER: {
    id: "CARRIER",
    name: "VALKYRIE CARRIER",
    unlockLevel: 5,
    desc: "Starts with LV 2 Seeker Pods & +15% Fire Rate",
    bonuses: {
      multiGun: 0,
      missiles: 2,
      tesla: 0,
      shieldMult: 0.95,
      fireRateMult: 1.15,
    },
  },
};

export function getPrestigeMultipliers(quantumCores = 0) {
  return {
    creditMult: +(1 + quantumCores * 0.05).toFixed(2),
    damageMult: +(1 + quantumCores * 0.025).toFixed(3),
  };
}

export function getDifficultyTuning(difficulty = 5) {
  const d = Math.max(0, Math.min(20, Number(difficulty) || 0));

  let label = "STANDARD";
  if (d === 0) label = "CAKEWALK";
  else if (d <= 3) label = "RELAXED";
  else if (d <= 7) label = "STANDARD";
  else if (d <= 11) label = "VETERAN";
  else if (d <= 15) label = "NIGHTMARE";
  else if (d <= 18) label = "CARNAGE";
  else label = "BLOODBATH";

  if (d <= 5) {
    const t = d / 5;
    return {
      level: d,
      label,
      hpMult: +(0.35 + t * 0.65).toFixed(2),
      speedMult: +(0.45 + t * 0.55).toFixed(2),
      spawnIntervalMult: +(2.1 - t * 1.1).toFixed(2),
      enemyFireCooldownMult: +(3.5 - t * 2.5).toFixed(2),
      boltSpeedMult: +(0.6 + t * 0.4).toFixed(2),
      damageTakenMult: +(0.3 + t * 0.7).toFixed(2),
      clusterBonus: 0,
      gemBonusMult: +(0.75 + t * 0.25).toFixed(2),
    };
  }

  const over = (d - 5) / 15;
  return {
    level: d,
    label,
    hpMult: +(1 + over * 1.8 + Math.pow(over, 1.5) * 1.2).toFixed(2),
    speedMult: +(1 + over * 1.05).toFixed(2),
    spawnIntervalMult: +Math.max(0.34, 1 - over * 0.64).toFixed(2),
    enemyFireCooldownMult: +Math.max(0.35, 1 - over * 0.62).toFixed(2),
    boltSpeedMult: +(1 + over * 0.75).toFixed(2),
    damageTakenMult: +(1 + over * 1.4).toFixed(2),
    clusterBonus: d >= 16 ? 2 : d >= 11 ? 1 : 0,
    gemBonusMult: +(1 + over * 1.0).toFixed(2),
  };
}

export function loadMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_META,
        lifetimeKillsByKind: createEmptyKillLedger(),
      };
    }
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_META,
      ...parsed,
      lifetimeKillsByKind: {
        ...createEmptyKillLedger(),
        ...(parsed.lifetimeKillsByKind || {}),
      },
      permanentUpgrades: {
        ...DEFAULT_META.permanentUpgrades,
        ...(parsed.permanentUpgrades || {}),
      },
    };
  } catch {
    return {
      ...DEFAULT_META,
      lifetimeKillsByKind: createEmptyKillLedger(),
    };
  }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
  return meta;
}

export function getShipLevelUpCost(shipLevel) {
  return Math.round(12 * Math.pow(1.45, shipLevel - 1));
}

export function getPermUpgradeCost(key, rank) {
  const base = { startingCr: 8, chassisArmor: 10, gemMagnet: 14 }[key] || 10;
  return Math.round(base * Math.pow(1.5, rank));
}
