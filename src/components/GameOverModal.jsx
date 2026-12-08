import {
  PERM_UPGRADES,
  WEAPON_ARMORY,
  QUANTUM_TECH,
  getShipLevelUpCost,
  getPermUpgradeCost,
  getWeaponUpgradeCost,
  getQuantumTechCost,
} from "../engine/MetaProgression";
import { formatCompact } from "../utils/formatters";

export function GameOverModal({
  postMortem,
  meta,
  onOpenDrydock,
  onRetry,
  onPrestige,
  onNewGame,
}) {
  const pendingCores = postMortem?.pendingCores || 0;
  const canPrestige = pendingCores >= 5;
  const coresBank = meta?.quantumCores || 0;

  // Check if any Drydock upgrade is affordable so we can light up the Drydock shortcut
  const hasAffordableWeapon = Object.values(WEAPON_ARMORY).some((spec) => {
    const rank = meta?.weaponLevels?.[spec.id] || 0;
    if (rank >= spec.maxRank) return false;
    const cost = getWeaponUpgradeCost(spec.id, rank);
    return (meta?.gems || 0) >= cost.gems && coresBank >= cost.cores;
  });

  const hasAffordableChassis =
    (meta?.gems || 0) >= getShipLevelUpCost(meta?.shipLevel || 1) ||
    Object.values(PERM_UPGRADES).some((spec) => {
      const rank = meta?.permanentUpgrades?.[spec.id] || 0;
      return (meta?.gems || 0) >= getPermUpgradeCost(spec.id, rank);
    });

  const hasAffordableCoreTech = Object.values(QUANTUM_TECH).some((spec) => {
    const rank = meta?.quantumTech?.[spec.id] || 0;
    if (rank >= spec.maxRank) return false;
    return coresBank >= getQuantumTechCost(spec.id, rank);
  });

  // const hasDrydockUpgrades =
  //   hasAffordableWeapon || hasAffordableChassis || hasAffordableCoreTech;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-2xl border border-rose-500/45 bg-slate-900/95 p-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-mono text-sm font-bold tracking-wider text-rose-400">
              HULL INTEGRITY CRITICAL
            </div>
            <h2 className="font-mono text-xl font-black tracking-wide text-white">
              SECTOR LOST • RND {postMortem.round}
            </h2>
          </div>

          <div className="text-right font-mono text-sm tabular-nums">
            <div className="font-bold text-cyan-300">
              {formatCompact(postMortem.score)} PTS
            </div>
            <div className="text-sm text-slate-400">
              {formatCompact(meta?.gems || 0)} GEMS
            </div>
            <div className="text-sm text-slate-400">
              {formatCompact(coresBank)} CORES
            </div>
          </div>
        </div>

        {/* Combat Post-Mortem Grid */}
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-mono text-sm tabular-nums">
          <div>
            <div className="text-sm tracking-wider text-slate-400">
              HOSTILES DESTROYED
            </div>
            <div className="mt-0.5 font-bold text-slate-100">
              {formatCompact(postMortem.kills)}
            </div>
          </div>
          <div>
            <div className="text-sm tracking-wider text-slate-400">
              CREDITS EARNED
            </div>
            <div className="mt-0.5 font-bold text-emerald-400">
              +{formatCompact(postMortem.creditsEarned)} CR
            </div>
          </div>
          <div>
            <div className="text-sm tracking-wider text-slate-400">
              RAILGUN ACCURACY
            </div>
            <div className="mt-0.5 font-bold text-sky-300">
              {postMortem.accuracy}%
            </div>
          </div>
          <div>
            <div className="text-sm tracking-wider text-slate-400">
              TRIAGE EFFICIENCY
            </div>
            <div className="mt-0.5 font-bold text-amber-300">
              {postMortem.triageRatio}% HVT
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 space-y-2 font-mono">
          {onOpenDrydock && (
            <button
              onClick={onOpenDrydock}
              className="relative flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/60 bg-amber-950/50 py-2.5 text-sm font-bold tracking-wider text-amber-200 transition hover:bg-amber-900/50 active:scale-[0.98]"
            >
              <span>OPEN DRYDOCK &amp; ARMORY</span>
              {/* {hasDrydockUpgrades && (
                <span
                  aria-label="Upgrades available"
                  className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)]"
                />
              )} */}
            </button>
          )}

          <button
            disabled={!canPrestige}
            onClick={onPrestige}
            className={`w-full rounded-xl border py-2 text-sm font-bold tracking-wider transition ${
              canPrestige
                ? "border-purple-400/60 bg-purple-950/60 text-purple-200 hover:bg-purple-900/60 active:scale-[0.98]"
                : "border-slate-800 bg-slate-950/60 text-slate-500"
            }`}
          >
            {canPrestige
              ? `PRESTIGE RESET (+${formatCompact(pendingCores)} CORES)`
              : `PRESTIGE LOCKED (NEED 5 CORES • ${pendingCores}/5)`}
          </button>

          {/* Example 75% / 25% split row */}
          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={onRetry}
              className="col-span-3 rounded-xl bg-cyan-400 py-3 font-mono text-base font-black tracking-wider text-slate-950 shadow-lg shadow-cyan-400/25 transition hover:bg-cyan-300 active:scale-[0.98] sm:text-lg"
            >
              RETRY ROUND {postMortem.round}
            </button>

            {onNewGame && (
              <button
                onClick={onNewGame}
                title="Wipe all progress and start a fresh run"
                className="col-span-1 rounded-xl border border-slate-800 bg-slate-950/70 px-2 py-3 text-xs font-bold tracking-wider text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300 active:scale-[0.98]"
              >
                NEW
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
