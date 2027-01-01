import {
  PERM_UPGRADES,
  WEAPON_ARMORY,
  QUANTUM_TECH,
  MARKETPLACE_EXCHANGES,
  getPermUpgradeCost,
  getWeaponUpgradeCost,
  getQuantumTechCost,
  getMarketplaceExchangeCost,
  isQuantumTechUnlocked,
} from "../../engine/MetaProgression";

export function buildDrydockJumpLinks({
  meta,
  credits,
  coresBank,
  shipCost,
  currentHull,
  refs,
}) {
  const hasAffordableWeapon = Object.values(WEAPON_ARMORY).some((spec) => {
    const rank = meta.weaponLevels?.[spec.id] || 0;
    if (rank >= spec.maxRank) return false;
    const cost = getWeaponUpgradeCost(spec.id, rank);
    return meta.gems >= cost.gems && coresBank >= cost.cores;
  });

  const hasAffordableChassis =
    meta.gems >= shipCost ||
    Object.values(PERM_UPGRADES).some((spec) => {
      const rank = meta.permanentUpgrades?.[spec.id] || 0;
      return meta.gems >= getPermUpgradeCost(spec.id, rank);
    });

  const hasAffordableCoreTech = Object.values(QUANTUM_TECH).some((spec) => {
    const rank = meta.quantumTech?.[spec.id] || 0;
    if (rank >= spec.maxRank) return false;
    if (!isQuantumTechUnlocked(spec.id, meta, currentHull)) return false;
    return coresBank >= getQuantumTechCost(spec.id, rank);
  });

  const hasAffordableExchange = Object.values(MARKETPLACE_EXCHANGES || {}).some(
    (offer) => {
      const count = meta.marketplaceCounts?.[offer.id] || 0;
      const cost = getMarketplaceExchangeCost(offer.id, count);
      return (credits || 0) >= cost.credits && (meta.gems || 0) >= cost.gems;
    }
  );

  return [
    {
      id: "WEAPONS",
      label: "ARMORY",
      ref: refs.weapons,
      available: hasAffordableWeapon,
      dotClass: "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]",
      hoverClass: "hover:text-amber-200",
    },
    {
      id: "GEMS",
      label: "CHASSIS",
      ref: refs.chassis,
      available: hasAffordableChassis,
      dotClass: "bg-fuchsia-400 shadow-[0_0_6px_rgba(232,121,249,0.9)]",
      hoverClass: "hover:text-fuchsia-300",
    },
    {
      id: "CORES",
      label: "CORE LAB",
      ref: refs.cores,
      available: hasAffordableCoreTech,
      dotClass: "bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)]",
      hoverClass: "hover:text-cyan-300",
    },
    {
      id: "MARKET",
      label: "MARKET",
      ref: refs.market,
      available: hasAffordableExchange,
      dotClass: "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]",
      hoverClass: "hover:text-emerald-300",
    },
    {
      id: "CODEX",
      label: "CODEX",
      ref: refs.codex,
      available: false,
      dotClass: "",
      hoverClass: "hover:text-slate-200",
    },
  ];
}
