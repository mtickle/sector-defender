import { getDifficultyTuning } from "../engine/MetaProgression";

function formatCompact(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs < 10_000) return Math.round(num).toLocaleString();

  const units = [
    { threshold: 1e12, suffix: "T" },
    { threshold: 1e9, suffix: "B" },
    { threshold: 1e6, suffix: "M" },
    { threshold: 1e3, suffix: "K" },
  ];

  for (const { threshold, suffix } of units) {
    if (abs >= threshold) {
      const scaled = num / threshold;
      const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      return `${Number(scaled.toFixed(decimals))}${suffix}`;
    }
  }
  return Math.round(num).toLocaleString();
}

export function TopTelemetryHud({
  hud,
  meta,
  muted,
  onChangeDifficulty,
  onToggleMute,
}) {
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

  const pillBase =
    "inline-flex items-center rounded-lg border px-2 py-1 text-[10px] font-bold leading-none tracking-wider whitespace-nowrap";

  return (
    <header className="relative z-10 mx-auto w-full max-w-2xl px-2.5 pt-2">
      <div className="rounded-xl border border-cyan-500/25 bg-slate-950/80 px-2.5 py-2 backdrop-blur-md">
        {/* Top Row: 5 Primary Counters */}
        <div className="grid grid-cols-5 items-center gap-1 font-mono tabular-nums">
          <StatCell
            label="SCORE"
            value={formatCompact(hud.score)}
            color="text-cyan-300"
          />
          <StatCell
            label="CREDITS"
            value={formatCompact(hud.credits)}
            color="text-emerald-400"
            align="center"
          />
          <StatCell
            label="GEMS"
            value={formatCompact(meta.gems)}
            color="text-fuchsia-400"
            align="center"
          />
          <StatCell
            label="CORES"
            value={formatCompact(meta.quantumCores || 0)}
            color="text-amber-300"
            align="center"
          />
          <StatCell
            label="COMBO"
            value={`${hud.combo.toFixed(1)}x`}
            color="text-amber-400"
            align="right"
          />
        </div>

        {/* Middle Row: Difficulty, Shield & Round Progress */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800/80 pt-1.5 font-mono text-[10px] tabular-nums">
          <div
            title={`DIFF ${diff.level} (${diff.label}) • HP ${diff.hpMult}x • SPD ${diff.speedMult}x • DMG ${diff.damageTakenMult}x`}
            className={`flex shrink-0 items-center gap-1 rounded-md border bg-slate-950/85 px-1.5 py-0.5 ${badgeTone}`}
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
              className="h-1 w-12 cursor-pointer accent-rose-400 sm:w-14"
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

          <span
            className={`shrink-0 whitespace-nowrap ${
              shieldPct < 30
                ? "font-bold text-rose-400 animate-pulse"
                : "text-sky-300"
            }`}
          >
            SHIELD {hud.shield}/{hud.maxShield}
          </span>

          <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            <span className="text-cyan-200">
              ROUND {hud.round} • {hud.roundKills}/{hud.roundKillTarget}
            </span>
            <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-800 sm:w-12">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400 transition-all duration-150"
                style={{ width: `${hud.roundPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Single-Line Status Pills + Audio */}
      <div className="mt-1.5 flex items-center justify-between gap-1 font-mono">
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
          <span
            className={`${pillBase} shrink-0 border-fuchsia-500/35 bg-slate-950/80 text-fuchsia-300`}
          >
            SHIP {meta.shipLevel}
          </span>

          <span
            title={`Prestige Rank ${meta.prestigeCount || 0}`}
            className={`${pillBase} shrink-0 border-purple-400/40 bg-purple-950/70 text-purple-200`}
          >
            PRESTIGE {meta.prestigeCount || 0}
          </span>

          {hud.mutator && (
            <span
              title={hud.mutator.desc}
              className={`${pillBase} truncate border-indigo-400/35 bg-indigo-950/75 text-indigo-300`}
            >
              {hud.mutator.name}
            </span>
          )}
        </div>

        <button
          onClick={onToggleMute}
          className={`${pillBase} shrink-0 border-slate-700/80 bg-slate-950/80 text-slate-300 transition hover:border-slate-500`}
          aria-label="Toggle audio"
        >
          {muted ? "🔇" : "🔊"}
        </button>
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
      <div className="text-[8px] tracking-wider text-slate-400 sm:text-[9px] sm:tracking-widest">
        {label}
      </div>
      <div
        className={`font-display truncate text-xs font-extrabold sm:text-base ${color}`}
      >
        {value}
      </div>
    </div>
  );
}
