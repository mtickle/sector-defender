import { getDifficultyTuning } from "../engine/MetaProgression";

const POLICIES = ["BALANCED", "GREEDY", "SURVIVAL"];

export function TopTelemetryHud({
  hud,
  meta,
  policy,
  muted,
  onSelectPolicy,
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
    <header className="relative z-10 mx-auto w-full max-w-2xl px-3 pt-2.5">
      <div className="rounded-xl border border-cyan-500/25 bg-slate-950/80 px-3 py-2 backdrop-blur-md">
        {/* Top Row: Primary Counters */}
        <div className="grid grid-cols-4 items-center gap-1.5 font-mono tabular-nums">
          <StatCell
            label="SCORE"
            value={hud.score.toLocaleString()}
            color="text-cyan-300"
          />
          <StatCell
            label="CREDITS"
            value={`${hud.credits.toLocaleString()} CR`}
            color="text-emerald-400"
            align="center"
          />
          <StatCell
            label="GEMS"
            value={meta.gems.toLocaleString()}
            color="text-fuchsia-400"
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
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5 font-mono text-[10px] tabular-nums sm:flex-nowrap">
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
              className="h-1 w-14 cursor-pointer accent-rose-400"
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
            <div className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400 transition-all duration-150"
                style={{ width: `${hud.roundPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Uniform Status Pills, Policy Switcher & Audio */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 font-mono">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`${pillBase} border-fuchsia-500/35 bg-slate-950/80 text-fuchsia-300`}
          >
            SHIP LV {meta.shipLevel}
          </span>

          {(meta.prestigeCount || 0) > 0 && (
            <span
              title={`Prestige Rank ${meta.prestigeCount}`}
              className={`${pillBase} border-purple-400/40 bg-purple-950/70 text-purple-200`}
            >
              PRESTIGE {meta.prestigeCount}
            </span>
          )}

          {(meta.quantumCores || 0) > 0 && (
            <span
              className={`${pillBase} border-amber-500/35 bg-slate-950/80 text-amber-300`}
            >
              {meta.quantumCores} CORES
            </span>
          )}

          {hud.mutator && (
            <span
              title={hud.mutator.desc}
              className={`${pillBase} max-w-[155px] truncate border-indigo-400/35 bg-indigo-950/75 text-indigo-300`}
            >
              {hud.mutator.name}
            </span>
          )}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-950/80 p-0.5">
            {POLICIES.map((p) => (
              <button
                key={p}
                onClick={() => onSelectPolicy(p)}
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold leading-none tracking-wider transition ${
                  policy === p
                    ? "bg-cyan-500/25 text-cyan-200"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            onClick={onToggleMute}
            className={`${pillBase} border-slate-700/80 bg-slate-950/80 text-slate-300 transition hover:border-slate-500`}
            aria-label="Toggle audio"
          >
            {muted ? "🔇" : "🔊"}
          </button>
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
    <div className={alignClass}>
      <div className="text-[9px] tracking-widest text-slate-400">{label}</div>
      <div
        className={`font-display text-sm font-extrabold sm:text-base ${color}`}
      >
        {value}
      </div>
    </div>
  );
}
