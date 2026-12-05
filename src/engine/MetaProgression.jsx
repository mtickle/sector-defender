const STORAGE_KEY = "sector_defender_meta_v1";

const DEFAULT_META = {
  gems: 0,
  shipLevel: 1,
  highestRound: 1,
  selectedHull: "VANGUARD",
  unlockedHulls: ["VANGUARD"],
  permanentUpgrades: {
    startingCr: 0, // +50 starting CR per rank
    chassisArmor: 0, // +25 base max shield per rank
    gemMagnet: 0, // +10% Gem payout per rank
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

export function loadMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_META };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_META,
      ...parsed,
      permanentUpgrades: {
        ...DEFAULT_META.permanentUpgrades,
        ...(parsed.permanentUpgrades || {}),
      },
    };
  } catch {
    return { ...DEFAULT_META };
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
