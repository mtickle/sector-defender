import {
  ECONOMY_RULES,
  SHIP_CHASSIS_CONFIG,
  TACTICAL_UPGRADES,
  PERM_UPGRADES,
  WEAPON_ARMORY,
  QUANTUM_TECH,
  HULL_PROFILES,
  DIFFICULTY_LABELS,
  MARKETPLACE_EXCHANGES,
} from "./GameBalanceConfig";

export {
  CURRENCIES,
  ECONOMY_RULES,
  SHIP_CHASSIS_CONFIG,
  TACTICAL_UPGRADES,
  PERM_UPGRADES,
  WEAPON_ARMORY,
  QUANTUM_TECH,
  HULL_PROFILES,
  MARKETPLACE_EXCHANGES,
} from "./GameBalanceConfig";

export function createEmptyMarketplaceCounts() {
  return {
    crToGems: 0,
    gemsToCores: 0,
    comboToCores: 0,
  };
}

export function resetMeta() {
  localStorage.removeItem(ECONOMY_RULES.storageKey);
  return loadMeta();
}

export const QUANTUM_TECH_PREREQS = {
  auxMissiles: { weaponKey: "missiles", label: "SEEKER PODS" },
  auxPatriot: { weaponKey: "patriot", label: "INTERCEPTORS" },
  teslaChain: { weaponKey: "tesla", label: "ELECTRIC BOLTS" },
};

export function isQuantumTechUnlocked(techKey, meta, hullProfile) {
  const req = QUANTUM_TECH_PREREQS[techKey];
  if (!req) return true;

  const armoryRank = meta?.weaponLevels?.[req.weaponKey] || 0;
  const hullBonus = hullProfile?.bonuses?.[req.weaponKey] || 0;
  return armoryRank > 0 || hullBonus > 0;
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
    difficulty: ECONOMY_RULES.startingDifficulty,
    selectedHull: "VANGUARD",
    unlockedHulls: ["VANGUARD"],
    quantumCores: 0,
    prestigeCount: 0,
    autoBuyEnabled: true,
    marketplaceCounts: createEmptyMarketplaceCounts(),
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
    const raw = localStorage.getItem(ECONOMY_RULES.storageKey);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw);
    const base = defaultMeta();
    return {
      ...base,
      ...parsed,
      marketplaceCounts: {
        ...createEmptyMarketplaceCounts(),
        ...(parsed.marketplaceCounts || {}),
      },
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

export function getMarketplaceExchangeCost(exchangeId, count = 0) {
  const offer = MARKETPLACE_EXCHANGES[exchangeId];
  if (!offer) {
    return { credits: Infinity, gems: Infinity };
  }

  const purchases = Math.max(0, Number(count) || 0);
  const mult = Math.pow(offer.costMult || 1, purchases);

  const credits =
    offer.giveCredits > 0
      ? Math.round(
          (offer.giveCredits + (offer.stepCredits || 0) * purchases) * mult
        )
      : 0;

  const gems =
    offer.giveGems > 0
      ? Math.round((offer.giveGems + (offer.stepGems || 0) * purchases) * mult)
      : 0;

  return { credits, gems };
}
export function saveMeta(nextMeta) {
  try {
    localStorage.setItem(ECONOMY_RULES.storageKey, JSON.stringify(nextMeta));
  } catch {
    // Ignore storage quota errors
  }
  return nextMeta;
}

export function getTacticalUpgradeCost(key, level = 0) {
  const spec = TACTICAL_UPGRADES[key];
  if (!spec) return Infinity;
  return Math.round(spec.baseCost * Math.pow(spec.costMult, level));
}

export function getShipLevelUpCost(shipLevel = 1) {
  return Math.round(
    SHIP_CHASSIS_CONFIG.baseCost *
      Math.pow(SHIP_CHASSIS_CONFIG.costMult, Math.max(0, shipLevel - 1))
  );
}

export function getPermUpgradeCost(key, rank = 0) {
  const spec = PERM_UPGRADES[key];
  if (!spec) return Infinity;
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
    damageMult: 1 + cores * ECONOMY_RULES.prestigeDamageBonusPerCore,
    creditMult: 1 + cores * ECONOMY_RULES.prestigeCreditBonusPerCore,
  };
}

export function getDifficultyTuning(
  rawLevel = ECONOMY_RULES.startingDifficulty
) {
  const level = Math.max(
    0,
    Math.min(ECONOMY_RULES.maxDifficulty, Math.round(Number(rawLevel) || 0))
  );
  const delta = level - ECONOMY_RULES.startingDifficulty;

  return {
    level,
    label: DIFFICULTY_LABELS[level] || "STANDARD",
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
