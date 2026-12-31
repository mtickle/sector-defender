import { useRef } from "react";
import {
  HULL_PROFILES,
  PERM_UPGRADES,
  WEAPON_ARMORY,
  QUANTUM_TECH,
  QUANTUM_TECH_PREREQS,
  MARKETPLACE_EXCHANGES,
  getShipLevelUpCost,
  getPermUpgradeCost,
  getWeaponUpgradeCost,
  getQuantumTechCost,
  getMarketplaceExchangeCost,
  getPrestigeMultipliers,
  isQuantumTechUnlocked,
} from "../engine/MetaProgression";
import { formatCompact } from "../utils/formatters";
import { DrydockTile } from "./DrydockTile";
import { EntityCodexSection } from "./EntityCodexDrawer";

export function DrydockModal({
  roundSummary,
  postMortem,
  meta,
  credits = 0,
  killsByKind = {},
  autoLaunchSec = 10,
  autoLaunchPaused = false,
  onToggleAutoLaunch,
  recommendedUpgrade = null,
  onUpgradeShip,
  onBuyPerm,
  onBuyWeaponUpgrade,
  onBuyQuantumTech,
  onExchangeCurrency,
  onSelectHull,
  onPrestige,
  onNextRound,
  onRetry,
  onNewGame,
  onClose,
}) {
  const weaponsRef = useRef(null);
  const chassisRef = useRef(null);
  const coresRef = useRef(null);
  const marketRef = useRef(null);
  const codexRef = useRef(null);

  const currentHull = HULL_PROFILES[meta.selectedHull || "VANGUARD"];

  // Distinguish entering after a loss ("postMortem") vs. after clearing a round ("victory")
  const isLossMode = Boolean(postMortem);
  const activeRound = postMortem?.round ?? roundSummary?.round ?? 1;

  const pauseOnAction =
    (fn) =>
    (...args) => {
      if (!isLossMode && !autoLaunchPaused) {
        onToggleAutoLaunch?.();
      }
      return fn?.(...args);
    };

  const isShipRec = recommendedUpgrade?.kind === "ship";

  const shipCost = getShipLevelUpCost(meta.shipLevel);
  const canUpgradeShip = meta.gems >= shipCost;
  const coresBank = meta.quantumCores || 0;
  const pendingCores =
    postMortem?.pendingCores ?? roundSummary?.pendingCores ?? 0;
  const canPrestige = pendingCores >= 5;
  const { damageMult, creditMult } = getPrestigeMultipliers(coresBank);

  // Affordability dots for each quick-jump link
  const hasAffordableWeapon = Object.values(WEAPON_ARMORY).some((spec) => {
    const rank = meta.weaponLevels?.[spec.id] || 0;
    if (rank >= spec.maxRank) return false;
    const cost = getWeaponUpgradeCost(spec.id, rank);
    return meta.gems >= cost.gems && coresBank >= cost.cores;
  });

  const hasAffordableChassis =
    canUpgradeShip ||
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

  const jumpLinks = [
    {
      id: "WEAPONS",
      label: "ARMORY",
      ref: weaponsRef,
      available: hasAffordableWeapon,
      dotClass: "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]",
      hoverClass: "hover:text-amber-200",
    },
    {
      id: "GEMS",
      label: "CHASSIS",
      ref: chassisRef,
      available: hasAffordableChassis,
      dotClass: "bg-fuchsia-400 shadow-[0_0_6px_rgba(232,121,249,0.9)]",
      hoverClass: "hover:text-fuchsia-300",
    },
    {
      id: "CORES",
      label: "CORE LAB",
      ref: coresRef,
      available: hasAffordableCoreTech,
      dotClass: "bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)]",
      hoverClass: "hover:text-cyan-300",
    },
    {
      id: "MARKET",
      label: "MARKET",
      ref: marketRef,
      available: hasAffordableExchange,
      dotClass: "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]",
      hoverClass: "hover:text-emerald-300",
    },
    {
      id: "CODEX",
      label: "CODEX",
      ref: codexRef,
      available: false,
      dotClass: "",
      hoverClass: "hover:text-slate-200",
    },
  ];

  const scrollToSection = (sectionRef) => {
    sectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-2xl border border-cyan-500/40 bg-slate-900/95 p-4 shadow-2xl">
        {/* Header: reflects whether the player cleared the round or entered from a loss */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div
              className={`text-sm font-bold tracking-wider ${
                isLossMode ? "text-rose-400" : "text-cyan-400"
              }`}
            >
              {isLossMode ? "EMERGENCY REFIT" : "SECTOR DRYDOCK & REFIT"}
            </div>
            <h2 className="font-mono text-xl font-black tracking-wide text-white">
              {isLossMode
                ? `ROUND ${activeRound} FAILED`
                : `ROUND ${activeRound} CLEARED`}
            </h2>
          </div>
          <div className="text-right font-mono text-xs tabular-nums leading-snug">
            {!isLossMode && roundSummary && (
              <div className="font-bold text-fuchsia-400">
                ROUND +{formatCompact(roundSummary.gemsEarned)} GEMS
              </div>
            )}
            <div className="text-slate-200">
              BANK:{" "}
              <span className="font-semibold text-white">
                {formatCompact(meta.gems)}
              </span>{" "}
              GEMS
            </div>
            <div className="text-slate-300">
              BANK:{" "}
              <span className="font-semibold text-white">
                {formatCompact(coresBank)}
              </span>{" "}
              CORES
            </div>
            <div className="text-emerald-300/90">
              BANK:{" "}
              <span className="font-semibold text-emerald-200">
                {formatCompact(credits)}
              </span>{" "}
              CR
            </div>
          </div>
        </div>

        {/* Compact Quick-Jump Anchor Bar with Purchase-Available Indicators */}
        <nav
          aria-label="Drydock sections"
          className="mt-2.5 flex items-center gap-1.5 overflow-x-auto 
          border-y border-slate-800/90 
          py-3.5 font-mono text-[10px] font-bold tracking-wider text-slate-400 sm:gap-2 sm:text-xs"
        >
          {jumpLinks.map((item, idx) => (
            <div key={item.id} className="flex items-center gap-2">
              {idx > 0 && <span className="text-slate-700">•</span>}
              <button
                type="button"
                onClick={() => scrollToSection(item.ref)}
                className={`shrink-0 inline-flex items-center gap-1.5 py-0.5 transition ${item.hoverClass}`}
              >
                <span>{item.label}</span>
                {item.available && (
                  <span
                    aria-label={`${item.label} upgrades available`}
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.dotClass}`}
                  />
                )}
              </button>
            </div>
          ))}
        </nav>

        {/* Single Scrollable Drydock Feed */}
        <div className="mt-3 flex-1 space-y-5 overflow-y-auto pr-0.5 font-mono">
          {/* SECTION 1: ARMORY */}
          <section ref={weaponsRef} className="scroll-mt-1 space-y-2">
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
                    onClick={pauseOnAction(() => onBuyWeaponUpgrade?.(spec.id))}
                  />
                );
              })}
            </div>
          </section>

          {/* SECTION 2: CHASSIS & HULLS */}
          <section
            ref={chassisRef}
            className="scroll-mt-1 space-y-2.5 border-t border-slate-800/80 pt-4"
          >
            <div className="text-xs font-bold tracking-wider text-fuchsia-300/90">
              CHASSIS &amp; PERMANENT SYSTEMS
            </div>

            {/* Ship Chassis Level Up */}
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
                onClick={pauseOnAction(onUpgradeShip)}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  canUpgradeShip
                    ? "bg-fuchsia-500 text-slate-950 hover:bg-fuchsia-400 active:scale-[0.98]"
                    : "bg-slate-800 text-slate-500"
                }`}
              >
                {formatCompact(shipCost)} GEMS
              </button>
            </div>

            {/* Permanent Gem Upgrades */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.values(PERM_UPGRADES).map((spec) => {
                const rank = meta.permanentUpgrades?.[spec.id] || 0;
                const cost = getPermUpgradeCost(spec.id, rank);
                const canAfford = meta.gems >= cost;
                const isRec =
                  recommendedUpgrade?.kind === "perm" &&
                  recommendedUpgrade?.key === spec.id;

                return (
                  <DrydockTile
                    key={spec.id}
                    tone="emerald"
                    disabled={!canAfford}
                    badge={isRec ? `REC • RK ${rank}` : `RK ${rank}`}
                    title={spec.name}
                    desc={spec.desc}
                    costLines={[`${formatCompact(cost)} GEMS`]}
                    onClick={pauseOnAction(() => onBuyPerm?.(spec.id))}
                  />
                );
              })}
            </div>

            {/* Hull Selector */}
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
                      onClick={pauseOnAction(() => onSelectHull?.(hull.id))}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          {/* SECTION 3: CORE LAB */}
          <section
            ref={coresRef}
            className="scroll-mt-1 space-y-2.5 border-t border-slate-800/80 pt-4"
          >
            <div className="text-xs font-bold tracking-wider text-cyan-300/90">
              CORE LAB • QUANTUM TECH
            </div>

            {/* Passive Core Multiplier Banner */}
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

            {/* Spendable Quantum Tech Upgrades */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.values(QUANTUM_TECH).map((spec) => {
                const rank = meta.quantumTech?.[spec.id] || 0;
                const maxed = rank >= spec.maxRank;
                const unlocked = isQuantumTechUnlocked(
                  spec.id,
                  meta,
                  currentHull
                );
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
                    desc={
                      unlocked || !prereq ? spec.desc : `REQ: ${prereq.label}`
                    }
                    costLines={costLines}
                    onClick={pauseOnAction(() => onBuyQuantumTech?.(spec.id))}
                  />
                );
              })}
            </div>
          </section>

          {/* SECTION 4: MARKET */}
          <section
            ref={marketRef}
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
                  (credits || 0) >= cost.credits &&
                  (meta.gems || 0) >= cost.gems;

                const rewardParts = [];
                if (offer.receiveGems > 0) {
                  rewardParts.push(`+${formatCompact(offer.receiveGems)} GEMS`);
                }
                if (offer.receiveCores > 0) {
                  const coreLabel = offer.receiveCores === 1 ? "CORE" : "CORES";
                  rewardParts.push(
                    `+${formatCompact(offer.receiveCores)} ${coreLabel}`
                  );
                }

                const costParts = [];
                if (cost.credits > 0) {
                  costParts.push(`${formatCompact(cost.credits)} CR`);
                }
                if (cost.gems > 0) {
                  costParts.push(`${formatCompact(cost.gems)} GEMS`);
                }

                return (
                  <DrydockTile
                    key={offer.id}
                    tone={offer.receiveCores > 0 ? "fuchsia" : "emerald"}
                    disabled={!canAfford}
                    badge={`BUY #${count} • RST`}
                    title={rewardParts.join(" + ")}
                    desc={offer.title}
                    costLines={[costParts.join(" + ")]}
                    onClick={pauseOnAction(() =>
                      onExchangeCurrency?.(offer.id)
                    )}
                  />
                );
              })}
            </div>
          </section>

          {/* SECTION 5: CODEX */}
          <section
            ref={codexRef}
            className="scroll-mt-1 space-y-2 border-t border-slate-800/80 pt-4"
          >
            <div className="text-xs font-bold tracking-wider text-slate-300">
              CODEX • HOSTILE &amp; ENTITY LOG
            </div>
            <EntityCodexSection killsByKind={killsByKind} />
          </section>
        </div>

        {/* Footer Actions: 3 exits in loss mode vs. next-round launch in victory mode */}
        <div className="mt-3 space-y-2 border-t border-slate-800 pt-3 font-mono">
          {isLossMode ? (
            <>
              {/* Exit 1: Buy & retry the failed round */}
              <button
                type="button"
                onClick={onRetry}
                className="w-full rounded-xl border border-cyan-900/90 bg-cyan-500/25 py-2 text-sm font-bold tracking-wider text-cyan-200 transition hover:bg-cyan-500/35 active:scale-[0.98]"
              >
                RETRY ROUND {activeRound}
              </button>

              {/* Exits 2 & 3: Cancel back to post-mortem vs. give up (new game) */}
              <div className="grid grid-cols-2 gap-2">
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-800 bg-slate-700/35 py-2 text-xs font-bold tracking-wider text-slate-200 transition hover:bg-slate-700/50 active:scale-[0.98]"
                  >
                    BACK TO REPORT
                  </button>
                )}
                {onNewGame && (
                  <button
                    type="button"
                    onClick={onNewGame}
                    className="rounded-xl border border-rose-950 bg-rose-500/20 py-2 text-xs font-bold tracking-wider text-rose-200 transition hover:bg-rose-500/30 active:scale-[0.98]"
                  >
                    GIVE UP (NEW)
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="text-center text-[11px] text-slate-400">
                {recommendedUpgrade
                  ? `Timeout applies REC (${
                      recommendedUpgrade.kind === "ship"
                        ? "Ship Chassis"
                        : recommendedUpgrade.key
                    }) if affordable`
                  : "Timeout launches next round"}
              </div>
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={onNextRound}
                  className="flex-1 rounded-xl border border-cyan-900/90 bg-cyan-500/25 py-2 text-sm font-bold tracking-wider text-cyan-200 tabular-nums transition hover:bg-cyan-500/35 active:scale-[0.98]"
                >
                  LAUNCH ROUND {activeRound + 1}{" "}
                  {/* {autoLaunchPaused
                    ? "(PAUSED)"
                    : `(${Math.max(0, autoLaunchSec)}s)`} */}
                </button>
                {/* {onToggleAutoLaunch && (
                  <button
                    type="button"
                    onClick={onToggleAutoLaunch}
                    className="rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-2 text-xs font-bold tracking-wider text-slate-200 transition hover:bg-slate-700 active:scale-[0.98]"
                  >
                    {autoLaunchPaused ? "RESUME" : "PAUSE"}
                  </button>
                )} */}
              </div>
            </>
          )}

          <button
            type="button"
            disabled={!canPrestige}
            onClick={pauseOnAction(onPrestige)}
            className={`w-full rounded-xl border py-2 text-sm font-bold tracking-wider transition ${
              canPrestige
                ? "border-purple-900/90 bg-purple-500/25 text-purple-200 hover:bg-purple-500/35 active:scale-[0.98]"
                : "border-slate-900 bg-slate-800/60 text-slate-400"
            }`}
          >
            {canPrestige
              ? `PRESTIGE RESET (+${formatCompact(pendingCores)} CORES)`
              : `PRESTIGE LOCKED (NEED 5 CORES • ${pendingCores}/5)`}
          </button>
        </div>
      </div>
    </div>
  );
}
