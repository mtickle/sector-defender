import {
  HULL_PROFILES,
  PERM_UPGRADES,
  WEAPON_ARMORY,
  QUANTUM_TECH,
  QUANTUM_TECH_PREREQS,
  MARKETPLACE_EXCHANGES,
  getPermUpgradeCost,
  getWeaponUpgradeCost,
  getQuantumTechCost,
  getMarketplaceExchangeCost,
  isQuantumTechUnlocked,
} from "../../engine/MetaProgression";
import { formatCompact } from "../../utils/formatters";
import { DrydockTile } from "../DrydockTile";
import { EntityCodexSection } from "../EntityCodexDrawer";

export function DrydockSections({
  refs,
  meta,
  credits,
  coresBank,
  shipCost,
  currentHull,
  damageMult,
  creditMult,
  killsByKind,
  recommendedUpgrade,
  onUpgradeShip,
  onBuyPerm,
  onBuyWeaponUpgrade,
  onBuyQuantumTech,
  onExchangeCurrency,
  onSelectHull,
}) {
  const isShipRec = recommendedUpgrade?.kind === "ship";
  const canUpgradeShip = meta.gems >= shipCost;

  return (
    <>
      <section ref={refs.weapons} className="scroll-mt-1 space-y-2">
        <div className="text-xs font-bold tracking-wider text-amber-300/90">
          ARMORY • HEAVY WEAPONS
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.values(WEAPON_ARMORY).map((spec) => {
            const rank = meta.weaponLevels?.[spec.id] || 0;
            const maxed = rank >= spec.maxRank;
            const cost = getWeaponUpgradeCost(spec.id, rank);
            const canAfford =
              !maxed && meta.gems >= cost.gems && coresBank >= cost.cores;
            const costLines = maxed
              ? ["INSTALLED"]
              : [
                  `${formatCompact(cost.gems)} GEMS`,
                  ...(cost.cores > 0
                    ? [`+ ${formatCompact(cost.cores)} CORES`]
                    : []),
                ];

            return (
              <DrydockTile
                key={spec.id}
                tone="amber"
                disabled={maxed || !canAfford}
                badge={maxed ? "MAX" : `LV ${rank}/${spec.maxRank}`}
                title={spec.name}
                desc={spec.desc}
                costLines={costLines}
                onClick={() => onBuyWeaponUpgrade?.(spec.id)}
              />
            );
          })}
        </div>
      </section>

      <section
        ref={refs.chassis}
        className="scroll-mt-1 space-y-2.5 border-t border-slate-800/80 pt-4"
      >
        <div className="text-xs font-bold tracking-wider text-fuchsia-300/90">
          CHASSIS &amp; PERMANENT SYSTEMS
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-fuchsia-500/35 bg-slate-950/80 p-2.5">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-fuchsia-300 sm:text-sm">
              <span>SHIP CHASSIS • LV {meta.shipLevel}</span>
              {isShipRec && (
                <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-amber-200">
                  REC
                </span>
              )}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">
              +20 Shield, +35 Start CR, +2 Upgrade Caps
            </div>
          </div>
          <button
            type="button"
            disabled={!canUpgradeShip}
            onClick={onUpgradeShip}
            className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold transition ${
              canUpgradeShip
                ? "bg-fuchsia-500 text-slate-950 hover:bg-fuchsia-400 active:scale-[0.98]"
                : "bg-slate-800 text-slate-500"
            }`}
          >
            {formatCompact(shipCost)} GEMS
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.values(PERM_UPGRADES).map((spec) => {
            const rank = meta.permanentUpgrades?.[spec.id] || 0;
            const cost = getPermUpgradeCost(spec.id, rank);
            const isRec =
              recommendedUpgrade?.kind === "perm" &&
              recommendedUpgrade?.key === spec.id;

            return (
              <DrydockTile
                key={spec.id}
                tone="emerald"
                disabled={meta.gems < cost}
                badge={isRec ? `REC • RK ${rank}` : `RK ${rank}`}
                title={spec.name}
                desc={spec.desc}
                costLines={[`${formatCompact(cost)} GEMS`]}
                onClick={() => onBuyPerm?.(spec.id)}
              />
            );
          })}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-bold tracking-wider text-slate-400">
            HULL CONFIGURATION
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.values(HULL_PROFILES).map((hull) => {
              const selected = meta.selectedHull === hull.id;
              return (
                <DrydockTile
                  key={hull.id}
                  tone="cyan"
                  active={selected}
                  title={hull.name}
                  desc={hull.desc}
                  costLines={[selected ? "ACTIVE HULL" : "SELECT HULL"]}
                  onClick={() => onSelectHull?.(hull.id)}
                />
              );
            })}
          </div>
        </div>
      </section>

      <section
        ref={refs.cores}
        className="scroll-mt-1 space-y-2.5 border-t border-slate-800/80 pt-4"
      >
        <div className="text-xs font-bold tracking-wider text-cyan-300/90">
          CORE LAB • QUANTUM TECH
        </div>

        <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 p-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-300 sm:text-sm">
            <span>BANKED QUANTUM CORES</span>
            <span>{formatCompact(coresBank)} CORES</span>
          </div>
          <div className="mt-0.5 text-xs text-amber-200/80">
            Active Passive Bonus: +
            {formatCompact(Math.round((damageMult - 1) * 100))}% DMG • +
            {formatCompact(Math.round((creditMult - 1) * 100))}% CR
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.values(QUANTUM_TECH).map((spec) => {
            const rank = meta.quantumTech?.[spec.id] || 0;
            const maxed = rank >= spec.maxRank;
            const unlocked = isQuantumTechUnlocked(spec.id, meta, currentHull);
            const prereq = QUANTUM_TECH_PREREQS[spec.id];
            const cost = getQuantumTechCost(spec.id, rank);
            const canAfford = !maxed && unlocked && coresBank >= cost;
            const costLines = maxed
              ? ["INSTALLED"]
              : !unlocked
              ? ["LOCKED"]
              : [`${formatCompact(cost)} CORES`];

            return (
              <DrydockTile
                key={spec.id}
                tone="amber"
                disabled={maxed || !canAfford}
                badge={maxed ? "MAX" : `RK ${rank}/${spec.maxRank}`}
                title={spec.name}
                desc={unlocked || !prereq ? spec.desc : `REQ: ${prereq.label}`}
                costLines={costLines}
                onClick={() => onBuyQuantumTech?.(spec.id)}
              />
            );
          })}
        </div>
      </section>

      <section
        ref={refs.market}
        className="scroll-mt-1 space-y-2.5 border-t border-slate-800/80 pt-4"
      >
        <div className="flex items-center justify-between text-xs font-bold tracking-wider text-emerald-300/90">
          <span>MARKET • CURRENCY EXCHANGE</span>
          <span>{formatCompact(credits)} CR AVAIL</span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Object.values(MARKETPLACE_EXCHANGES).map((offer) => {
            const count = meta.marketplaceCounts?.[offer.id] || 0;
            const cost = getMarketplaceExchangeCost(offer.id, count);
            const canAfford =
              (credits || 0) >= cost.credits && (meta.gems || 0) >= cost.gems;
            const rewardParts = [
              ...(offer.receiveGems > 0
                ? [`+${formatCompact(offer.receiveGems)} GEMS`]
                : []),
              ...(offer.receiveCores > 0
                ? [
                    `+${formatCompact(offer.receiveCores)} ${
                      offer.receiveCores === 1 ? "CORE" : "CORES"
                    }`,
                  ]
                : []),
            ];
            const costParts = [
              ...(cost.credits > 0
                ? [`${formatCompact(cost.credits)} CR`]
                : []),
              ...(cost.gems > 0 ? [`${formatCompact(cost.gems)} GEMS`] : []),
            ];

            return (
              <DrydockTile
                key={offer.id}
                tone={offer.receiveCores > 0 ? "fuchsia" : "emerald"}
                disabled={!canAfford}
                badge={`BUY #${count} • RST`}
                title={rewardParts.join(" + ")}
                desc={offer.title}
                costLines={[costParts.join(" + ")]}
                onClick={() => onExchangeCurrency?.(offer.id)}
              />
            );
          })}
        </div>
      </section>

      <section
        ref={refs.codex}
        className="scroll-mt-1 space-y-2 border-t border-slate-800/80 pt-4"
      >
        <div className="text-xs font-bold tracking-wider text-slate-300">
          CODEX • HOSTILE &amp; ENTITY LOG
        </div>
        <EntityCodexSection killsByKind={killsByKind} />
      </section>
    </>
  );
}
