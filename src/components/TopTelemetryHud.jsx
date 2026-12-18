import { useState, useEffect } from "react";
import { FIXED_DIFFICULTY_LEVEL } from "../engine/GameBalanceConfig";
import { formatCompact } from "../utils/formatters";

export function TopTelemetryHud({
  hud,
  meta,
  muted,
  hudIntensity = "vivid",
  onToggleMute,
  onNewGame,
  onOpenHelp,
  onCycleHudIntensity,
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = setTimeout(() => setConfirmReset(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmReset]);

  const handleNewGameClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    onNewGame?.();
  };

  const shieldPct = Math.round((hud.shield / Math.max(1, hud.maxShield)) * 100);
  const remainingKills = Math.max(
    0,
    (hud.roundKillTarget || 0) - (hud.roundKills || 0)
  );

  const shieldValueColor = hud.isBonusMeteorRound
    ? "text-rose-200"
    : shieldPct < 30
    ? "animate-pulse text-rose-400"
    : "text-sky-300";

  return (
    <header className="relative z-10 mx-auto w-full max-w-2xl px-2 pt-1.5 sm:px-3 sm:pt-2">
      <div
        className={`rounded-xl border px-2 py-1.5 backdrop-blur-md transition-colors sm:px-3 sm:py-2 ${
          hud.isBonusMeteorRound
            ? "border-rose-500/50 bg-rose-950/85"
            : "border-cyan-500/25 bg-slate-950/85"
        }`}
      >
        {/* Row 1: Round, Spendable Currencies & Combo */}
        <div className="flex items-center justify-between gap-1 font-mono tabular-nums">
          <StatCell label="RND" value={hud.round} color="text-cyan-300" />
          <StatCell
            label="CR"
            value={formatCompact(hud.credits)}
            color="text-emerald-400"
          />
          <StatCell
            label="GEMS"
            value={formatCompact(meta.gems)}
            color="text-fuchsia-400"
          />
          <StatCell
            label="CORES"
            value={formatCompact(meta.quantumCores || 0)}
            color="text-amber-300"
          />
          <StatCell
            label="CMB"
            value={`${Number(hud.combo ?? 1).toFixed(1)}x`}
            color="text-amber-400"
            align="right"
          />
        </div>

        {/* Row 2: Shield, Remaining Kills / Timer & Utility Controls */}
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1 font-mono text-sm tabular-nums sm:mt-1.5 sm:pt-1.5 sm:text-xs">
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
            <div
              title={`Difficulty pegged at ${FIXED_DIFFICULTY_LEVEL}`}
              className="flex shrink-0 items-baseline gap-1 whitespace-nowrap"
            >
              {hud.isBonusMeteorRound ? (
                <span className="font-bold text-rose-200">INVULN</span>
              ) : (
                <>
                  <span className="tracking-tight text-slate-400">SHIELD:</span>
                  <span className={`font-bold ${shieldValueColor}`}>
                    {formatCompact(hud.shield)}/{formatCompact(hud.maxShield)}
                  </span>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-baseline gap-1 whitespace-nowrap">
              {hud.isBonusMeteorRound ? (
                <>
                  <span className="tracking-tight text-slate-400">TMR:</span>
                  <span className="font-bold text-rose-200">
                    {Number(hud.bonusTimer ?? 0).toFixed(1)}s
                  </span>
                </>
              ) : (
                <>
                  <span className="tracking-tight text-slate-400">REMAIN:</span>
                  <span className="font-bold text-cyan-200">
                    {formatCompact(remainingKills)}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={onToggleMute}
              className="inline-flex items-center rounded-md border border-slate-700/80 bg-slate-950/90 px-1.5 py-0.5 text-[11px] text-slate-300 transition hover:border-slate-500 sm:px-2 sm:text-xs"
              aria-label="Toggle audio"
            >
              {muted ? "🔇" : "🔊"}
            </button>

            <button
              onClick={onOpenHelp}
              className="inline-flex items-center rounded-md border border-cyan-500/40 bg-slate-950/90 px-1.5 py-0.5 text-[11px] font-bold text-cyan-300 transition hover:border-cyan-400 hover:text-white sm:px-2 sm:text-xs"
              aria-label="Open field manual"
            >
              ?
            </button>

            <button
              onClick={handleNewGameClick}
              title="Wipe all progress and start a fresh run"
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-bold tracking-tight whitespace-nowrap transition sm:px-2 sm:text-xs ${
                confirmReset
                  ? "animate-pulse border-rose-500 bg-rose-600/30 text-rose-200"
                  : "border-slate-700/80 bg-slate-950/90 text-slate-400 hover:border-rose-500/50 hover:text-rose-300"
              }`}
            >
              {confirmReset ? "RESET?" : "NEW"}
            </button>

            <button
              type="button"
              onClick={onCycleHudIntensity}
              title="Cycle display intensity"
              className="inline-flex items-center rounded-md border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-cyan-200 transition hover:bg-cyan-500/25 active:scale-[0.98] sm:px-2 sm:text-xs"
            >
              HUD: {hudIntensity.toUpperCase()}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

function StatCell({ label, value, color, align = "left" }) {
  const alignClass =
    align === "center"
      ? "text-center"
      : align === "right"
      ? "text-right"
      : "text-left";

  return (
    <div
      className={`flex shrink-0 items-baseline gap-0.5 sm:gap-1 ${alignClass}`}
    >
      <span className="text-sm tracking-tight text-slate-400 sm:text-xs">
        {label}:
      </span>
      <span
        className={`font-mono text-sm font-bold tabular-nums sm:text-base ${color}`}
      >
        {value}
      </span>
    </div>
  );
}
