import { useState, useEffect } from "react";
import { getDifficultyTuning } from "../engine/MetaProgression";
import { formatCompact } from "../utils/formatters";

export function TopTelemetryHud({
  hud,
  meta,
  muted,
  onChangeDifficulty,
  onToggleMute,
  onNewGame,
  onOpenHelp,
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
  const diff = getDifficultyTuning(meta.difficulty ?? 5);
  const badgeTone =
    diff.level === 0
      ? "border-emerald-500/40 text-emerald-300"
      : diff.level <= 7
      ? "border-sky-500/40 text-sky-300"
      : diff.level <= 14
      ? "border-amber-500/50 text-amber-300"
      : "border-rose-500/70 text-rose-400";

  return (
    <header className="relative z-10 mx-auto w-full max-w-2xl px-2.5 pt-2">
      <div
        className={`rounded-xl border px-2.5 py-2 backdrop-blur-md transition-colors ${
          hud.isBonusMeteorRound
            ? "border-rose-500/50 bg-rose-950/85"
            : "border-cyan-500/25 bg-slate-950/85"
        }`}
      >
        {/* Row 1: Round, Spendable Currencies & Combo */}
        <div className="grid grid-cols-5 items-center gap-1 font-mono tabular-nums">
          <StatCellWide
            label="RND"
            value={hud.round}
            color="text-cyan-300"
            align="left"
          />
          <StatCellWide
            label="CR"
            value={formatCompact(hud.credits)}
            color="text-emerald-400"
            align="center"
          />
          <StatCellWide
            label="GEMS"
            value={formatCompact(meta.gems)}
            color="text-fuchsia-400"
            align="center"
          />
          <StatCellWide
            label="CORES"
            value={formatCompact(meta.quantumCores || 0)}
            color="text-amber-300"
            align="center"
          />
          <StatCellWide
            label="COMBO"
            value={`${hud.combo.toFixed(1)}x`}
            color="text-amber-400"
            align="right"
          />
        </div>

        {/* Row 2: Difficulty Slider, Compact Shield, Audio & New Game */}
        <div className="mt-1.5 flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-1.5 font-mono text-[10px] tabular-nums">
          <div
            title={`DIFF ${diff.level} (${diff.label}) • HP ${diff.hpMult}x • SPD ${diff.speedMult}x • DMG ${diff.damageTakenMult}x`}
            className={`flex shrink-0 items-center gap-1 rounded-md border bg-slate-950/90 px-1.5 py-0.5 ${badgeTone}`}
          >
            <button
              disabled={diff.level <= 0}
              onClick={() => onChangeDifficulty?.(diff.level - 1)}
              className="px-0.5 font-bold hover:text-white disabled:opacity-35"
              aria-label="Decrease difficulty"
            >
              −
            </button>
            <span className="font-bold tracking-tight whitespace-nowrap">
              DIFF {diff.level}
            </span>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={diff.level}
              onChange={(e) => onChangeDifficulty?.(Number(e.target.value))}
              className="h-1 w-10 cursor-pointer accent-rose-400 sm:w-16"
            />
            <button
              disabled={diff.level >= 20}
              onClick={() => onChangeDifficulty?.(diff.level + 1)}
              className="px-0.5 font-bold hover:text-white disabled:opacity-35"
              aria-label="Increase difficulty"
            >
              +
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`whitespace-nowrap font-bold ${
                hud.isBonusMeteorRound
                  ? "text-rose-200"
                  : shieldPct < 30
                  ? "text-rose-400 animate-pulse"
                  : "text-sky-300"
              }`}
            >
              {hud.isBonusMeteorRound
                ? "INVULNERABLE"
                : `SHD ${formatCompact(hud.shield)}/${formatCompact(
                    hud.maxShield
                  )}`}
            </span>

            <button
              onClick={onToggleMute}
              className="inline-flex items-center rounded-md border border-slate-700/80 bg-slate-950/90 px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:border-slate-500"
              aria-label="Toggle audio"
            >
              {muted ? "🔇" : "🔊"}
            </button>

            <button
              onClick={onOpenHelp}
              className="inline-flex items-center rounded-md border border-cyan-500/40 bg-slate-950/90 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300 transition hover:border-cyan-400 hover:text-white"
              aria-label="Open field manual"
            >
              ?
            </button>

            <button
              onClick={handleNewGameClick}
              title="Wipe all progress and start a fresh run"
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-bold tracking-wider whitespace-nowrap transition ${
                confirmReset
                  ? "border-rose-500 bg-rose-600/30 text-rose-200 animate-pulse"
                  : "border-slate-700/80 bg-slate-950/90 text-slate-400 hover:border-rose-500/50 hover:text-rose-300"
              }`}
            >
              {confirmReset ? "RESET?" : "NEW"}
            </button>
          </div>
        </div>

        {/* Row 3: Quota Progress Bar & Active Mutator */}
        <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5 font-mono text-[10px] tabular-nums">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className={`shrink-0 font-bold whitespace-nowrap ${
                hud.isBonusMeteorRound ? "text-rose-200" : "text-cyan-200"
              }`}
            >
              {hud.isBonusMeteorRound
                ? `TIMER: ${hud.bonusTimer.toFixed(1)}s`
                : `QUOTA: ${formatCompact(hud.roundKills)}/${formatCompact(
                    hud.roundKillTarget
                  )}`}
            </span>
            <div className="h-1.5 min-w-[40px] flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.isBonusMeteorRound
                    ? "bg-gradient-to-r from-rose-500 to-amber-400"
                    : "bg-gradient-to-r from-cyan-400 to-fuchsia-400"
                }`}
                style={{ width: `${hud.roundPct}%` }}
              />
            </div>
          </div>

          {hud.mutator && (
            <span
              title={hud.mutator.desc}
              className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-bold tracking-wider whitespace-nowrap ${
                hud.isBonusMeteorRound
                  ? "border-rose-400/60 bg-rose-900/75 text-rose-200 animate-pulse"
                  : "border-indigo-400/35 bg-indigo-950/75 text-indigo-300"
              }`}
            >
              {hud.mutator.name}
            </span>
          )}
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
    <div className={`${alignClass} min-w-0`}>
      <div className="text-[10px] tracking-wider text-slate-400 sm:text-[9px] md:tracking-widest">
        {label}
      </div>
      <div
        className={`font-mono tabular-nums truncate text-xs font-bold sm:text-base ${color}`}
      >
        {value}
      </div>
    </div>
  );
}

function StatCellWide({ label, value, color, align = "left" }) {
  const justifyClass =
    align === "center"
      ? "justify-center text-center"
      : align === "right"
      ? "justify-end text-right"
      : "justify-start text-left";

  return (
    <div className={`flex min-w-0 items-baseline gap-1 ${justifyClass}`}>
      <span className="truncate font-mono text-sm font-bold tabular-nums ">
        {label}:
      </span>
      <span
        className={`truncate font-mono text-sm font-bold tabular-nums  ${color}`}
      >
        {value}
      </span>
    </div>
  );
}
