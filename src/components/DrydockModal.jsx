import { useState } from "react";
import {
  HULL_PROFILES,
  PERM_UPGRADES,
  WEAPON_ARMORY,
  QUANTUM_TECH,
  getShipLevelUpCost,
  getPermUpgradeCost,
  getWeaponUpgradeCost,
  getQuantumTechCost,
  getPrestigeMultipliers,
} from "../engine/MetaProgression";
import { formatCompact } from "../utils/formatters";

export function DrydockModal({
  roundSummary,
  meta,
  onUpgradeShip,
  onBuyPerm,
  onBuyWeaponUpgrade,
  onBuyQuantumTech,
  onSelectHull,
  onPrestige,
  onNextRound,
}) {
  const [tab, setTab] = useState("WEAPONS");

  const shipCost = getShipLevelUpCost(meta.shipLevel);
  const canUpgradeShip = meta.gems >= shipCost;
  const coresBank = meta.quantumCores || 0;
  const pendingCores = roundSummary?.pendingCores || 0;
  const canPrestige = pendingCores >= 5;
  const { damageMult, creditMult } = getPrestigeMultipliers(coresBank);

  // Tab affordability indicators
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
    return coresBank >= getQuantumTechCost(spec.id, rank);
  });

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-2xl border border-cyan-500/40 bg-slate-900/95 p-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold tracking-[0.25em] text-cyan-400">
              SECTOR DRYDOCK &amp; REFIT
            </div>
            <h2 className="font-display text-xl font-black tracking-wide text-white">
              ROUND {roundSummary.round} CLEARED
            </h2>
          </div>

          <div className="text-right font-mono text-[11px] tabular-nums">
            <div className="font-bold text-fuchsia-400">
              +{formatCompact(roundSummary.gemsEarned)} GEMS
            </div>
            <div className="text-[10px] text-slate-400">
              {formatCompact(meta.gems)} GEMS • {formatCompact(coresBank)} CORES
            </div>
          </div>
        </div>

        {/* 3-Tab Switcher with Affordability Dots */}
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-950/90 p-1 font-mono text-[10px] font-bold">
          <button
            onClick={() => setTab("WEAPONS")}
            className={`relative flex items-center justify-center gap-1.5 rounded-lg py-1.5 tracking-wider transition ${
              tab === "WEAPONS"
                ? "bg-amber-500/25 text-amber-200 shadow-inner"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>ARMORY</span>
            {hasAffordableWeapon && (
              <span
                aria-label="Upgrades available"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]"
              />
            )}
          </button>

          <button
            onClick={() => setTab("GEMS")}
            className={`relative flex items-center justify-center gap-1.5 rounded-lg py-1.5 tracking-wider transition ${
              tab === "GEMS"
                ? "bg-fuchsia-500/25 text-fuchsia-300 shadow-inner"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>CHASSIS ({formatCompact(meta.gems)})</span>
            {hasAffordableChassis && (
              <span
                aria-label="Upgrades available"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-fuchsia-400 shadow-[0_0_6px_rgba(232,121,249,0.9)]"
              />
            )}
          </button>

          <button
            onClick={() => setTab("CORES")}
            className={`relative flex items-center justify-center gap-1.5 rounded-lg py-1.5 tracking-wider transition ${
              tab === "CORES"
                ? "bg-cyan-500/25 text-cyan-300 shadow-inner"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>CORE LAB ({formatCompact(coresBank)})</span>
            {hasAffordableCoreTech && (
              <span
                aria-label="Upgrades available"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)]"
              />
            )}
          </button>
        </div>

        {/* Scrollable Tab Body */}
        <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-0.5 font-mono">
          {tab === "WEAPONS" ? (
            <>
              <div className="text-[10px] font-bold tracking-widest text-amber-300/90">
                PERMANENT HEAVY WEAPONS (GEMS + CORES)
              </div>
              {Object.values(WEAPON_ARMORY).map((spec) => {
                const rank = meta.weaponLevels?.[spec.id] || 0;
                const maxed = rank >= spec.maxRank;
                const cost = getWeaponUpgradeCost(spec.id, rank);
                const canAfford =
                  !maxed && meta.gems >= cost.gems && coresBank >= cost.cores;

                return (
                  <div
                    key={spec.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                        <span className="truncate">{spec.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-amber-300">
                          {maxed ? "MAX" : `LV ${rank}/${spec.maxRank}`}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {spec.desc}
                      </div>
                    </div>

                    <button
                      disabled={maxed || !canAfford}
                      onClick={() => onBuyWeaponUpgrade?.(spec.id)}
                      className={`shrink-0 rounded-lg px-2.5 py-1.5 text-right text-[10px] font-bold leading-tight transition ${
                        maxed
                          ? "bg-cyan-950 text-cyan-300"
                          : canAfford
                          ? "bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-[0.98]"
                          : "bg-slate-800 text-slate-500"
                      }`}
                    >
                      {maxed ? (
                        "INSTALLED"
                      ) : (
                        <>
                          <div>{formatCompact(cost.gems)} GEMS</div>
                          {cost.cores > 0 && (
                            <div>+ {formatCompact(cost.cores)} CORES</div>
                          )}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </>
          ) : tab === "GEMS" ? (
            <>
              {/* Ship Chassis Level Up */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-fuchsia-500/35 bg-slate-950/80 p-3">
                <div>
                  <div className="text-xs font-bold text-fuchsia-300">
                    SHIP CHASSIS • LV {meta.shipLevel}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    +20 Shield, +35 Start CR, +2 Upgrade Caps
                  </div>
                </div>
                <button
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

              {/* Permanent Gem Upgrades */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold tracking-widest text-slate-400">
                  PERMANENT SYSTEMS
                </div>
                {Object.values(PERM_UPGRADES).map((spec) => {
                  const rank = meta.permanentUpgrades?.[spec.id] || 0;
                  const cost = getPermUpgradeCost(spec.id, rank);
                  const canAfford = meta.gems >= cost;
                  return (
                    <div
                      key={spec.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                          <span className="truncate">{spec.name}</span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-cyan-300">
                            RK {rank}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {spec.desc}
                        </div>
                      </div>
                      <button
                        disabled={!canAfford}
                        onClick={() => onBuyPerm(spec.id)}
                        className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                          canAfford
                            ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300 active:scale-[0.98]"
                            : "bg-slate-800 text-slate-500"
                        }`}
                      >
                        {formatCompact(cost)} GEMS
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Hull Selector */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold tracking-widest text-slate-400">
                  HULL CONFIGURATION
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {Object.values(HULL_PROFILES).map((hull) => {
                    const selected = meta.selectedHull === hull.id;
                    return (
                      <button
                        key={hull.id}
                        onClick={() => onSelectHull(hull.id)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? "border-cyan-400 bg-cyan-950/50"
                            : "border-slate-800 bg-slate-950/70 hover:border-slate-600"
                        }`}
                      >
                        <div className="text-[11px] font-bold text-cyan-200">
                          {hull.name}
                        </div>
                        <div className="mt-1 text-[9px] leading-snug text-slate-400">
                          {hull.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Passive Core Multiplier Banner */}
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 p-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>BANKED QUANTUM CORES</span>
                  <span>{formatCompact(coresBank)} CORES</span>
                </div>
                <div className="mt-1 text-[10px] text-amber-200/80">
                  Active Passive Bonus: +
                  {formatCompact(Math.round((damageMult - 1) * 100))}% DMG • +
                  {formatCompact(Math.round((creditMult - 1) * 100))}% CR
                </div>
              </div>

              {/* Spendable Quantum Tech Upgrades */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold tracking-widest text-slate-400">
                  ORDNANCE &amp; AUTOMATION LAB
                </div>
                {Object.values(QUANTUM_TECH).map((spec) => {
                  const rank = meta.quantumTech?.[spec.id] || 0;
                  const maxed = rank >= spec.maxRank;
                  const cost = getQuantumTechCost(spec.id, rank);
                  const canAfford = !maxed && coresBank >= cost;
                  return (
                    <div
                      key={spec.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                          <span className="truncate">{spec.name}</span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-amber-300">
                            {maxed ? "MAX" : `RK ${rank}/${spec.maxRank}`}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {spec.desc}
                        </div>
                      </div>
                      <button
                        disabled={maxed || !canAfford}
                        onClick={() => onBuyQuantumTech?.(spec.id)}
                        className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                          maxed
                            ? "bg-cyan-950 text-cyan-300"
                            : canAfford
                            ? "bg-amber-400 text-slate-950 hover:bg-amber-300 active:scale-[0.98]"
                            : "bg-slate-800 text-slate-500"
                        }`}
                      >
                        {maxed ? "INSTALLED" : `${formatCompact(cost)} CORES`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-3 space-y-2 border-t border-slate-800 pt-3 font-mono">
          <button
            onClick={onNextRound}
            className="font-display w-full rounded-xl bg-cyan-400 py-3 text-sm font-black tracking-widest text-slate-950 shadow-lg shadow-cyan-400/25 transition hover:bg-cyan-300 active:scale-[0.98]"
          >
            LAUNCH ROUND {roundSummary.round + 1}
          </button>

          <button
            disabled={!canPrestige}
            onClick={onPrestige}
            className={`w-full rounded-xl border py-2 text-[11px] font-bold tracking-wider transition ${
              canPrestige
                ? "border-purple-400/60 bg-purple-950/60 text-purple-200 hover:bg-purple-900/60 active:scale-[0.98]"
                : "border-slate-800 bg-slate-950/60 text-slate-500"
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
