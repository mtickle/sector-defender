import {
  PERM_UPGRADES,
  getPermUpgradeCost,
  getShipLevelUpCost,
} from "./MetaProgression";

const PREFERRED_ORDER = ["shield", "hull", "damage", "fireRate", "economy"];

export function getRecommendedDrydockUpgrade(meta) {
  if (!meta) return null;
  const gems = meta.gems || 0;

  const shipCost = getShipLevelUpCost(meta.shipLevel || 1);
  if (typeof shipCost === "number" && gems >= shipCost) {
    return { kind: "ship", key: "shipLevel", cost: shipCost };
  }

  const permKeys = Object.keys(PERM_UPGRADES || {});
  const orderedKeys = [
    ...PREFERRED_ORDER.filter((k) => permKeys.includes(k)),
    ...permKeys.filter((k) => !PREFERRED_ORDER.includes(k)),
  ];

  const permLevels = meta.permanentUpgrades || {};
  for (const key of orderedKeys) {
    const spec = PERM_UPGRADES[key];
    const rank = permLevels[key] || 0;
    if (spec?.maxRank != null && rank >= spec.maxRank) continue;

    const rawCost = getPermUpgradeCost(key, rank);
    const cost = typeof rawCost === "number" ? rawCost : rawCost?.gems;
    if (typeof cost === "number" && gems >= cost) {
      return { kind: "perm", key, cost };
    }
  }

  return null;
}
