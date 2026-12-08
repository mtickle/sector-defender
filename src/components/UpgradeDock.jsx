import { formatCompact } from "../utils/formatters";

const CORE_UPGRADES = [
  { key: "fireRate", title: "FIRE RATE" },
  { key: "damage", title: "DAMAGE" },
  { key: "turnSpeed", title: "TURN SPD" },
  { key: "shield", title: "SHIELD CAP" },
];

const EQUIPPED_WEAPONS = [
  { key: "multiGun", label: "GUN" },
  { key: "missiles", label: "SEEKERS" },
  { key: "patriot", label: "INT" },
  { key: "tesla", label: "ARC" },
];

function formatStatReadout(stat) {
  if (typeof stat !== "string") return stat;
  return stat.replace(/^(\d+(?:\.\d+)?)/, (_, digits) =>
    formatCompact(Number(digits))
  );
}

export function UpgradeDock({ hud, onBuyUpgrade }) {
  const isLocked = hud.gameOver || hud.roundComplete;

  return (
    <footer className="relative z-10 mx-auto w-full max-w-2xl space-y-1 px-2 pb-1.5 sm:space-y-1.5 sm:px-2.5 sm:pb-2.5">
      {/* Compact Read-Only Equipped Heavy Weapons Strip */}
      <div className="grid grid-cols-4 gap-1 font-mono">
        {EQUIPPED_WEAPONS.map(({ key, label }) => {
          const w = hud.upgrades?.[key];
          const online = (w?.level || 0) > 0;
          return (
            <div
              key={key}
              className={`flex min-w-0 items-center justify-between gap-1 rounded-lg border px-1.5 py-0.5 whitespace-nowrap sm:px-2 sm:py-1 ${
                online
                  ? "border-amber-500/35 bg-amber-950/35 text-amber-200"
                  : "border-slate-800/80 bg-slate-950/75 text-slate-500"
              }`}
            >
              <span className="text-[10px] font-bold sm:text-xs">{label}</span>
              <span className="truncate text-[10px] font-semibold sm:text-xs">
                {w?.stat || "OFF"}
              </span>
            </div>
          );
        })}
      </div>

      {/* 2x2 Tactical Credit Upgrade Grid */}
      <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
        {CORE_UPGRADES.map(({ key, title }) => (
          <UpgradeCard
            key={key}
            title={title}
            upgrade={hud.upgrades[key]}
            credits={hud.credits}
            disabled={isLocked}
            onBuy={() => onBuyUpgrade(key)}
          />
        ))}
      </div>
    </footer>
  );
}

function UpgradeCard({ title, upgrade, credits, disabled, onBuy }) {
  if (!upgrade) return null;
  const canAfford = !upgrade.maxed && credits >= upgrade.cost && !disabled;

  return (
    <button
      disabled={upgrade.maxed || disabled}
      onClick={onBuy}
      className={`flex flex-col justify-between rounded-xl border px-2.5 py-1.5 text-left font-mono transition active:scale-[0.98] sm:px-3 sm:py-2 ${
        upgrade.maxed
          ? "border-cyan-500/40 bg-cyan-950/40"
          : canAfford
          ? "border-emerald-400/80 bg-emerald-950/70 shadow-[0_0_18px_rgba(16,185,129,0.28)]"
          : "border-slate-800/90 bg-slate-950/80 opacity-75"
      }`}
    >
      <div className="flex items-center justify-between gap-1 whitespace-nowrap">
        <span className="text-xs font-bold text-slate-200 sm:text-sm">
          {title}
        </span>
        <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-cyan-300 sm:text-xs">
          {upgrade.maxed ? "MAX" : `LV ${upgrade.level}/${upgrade.maxLevel}`}
        </span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-1 text-xs tabular-nums whitespace-nowrap sm:mt-1 sm:text-sm">
        <span className="font-semibold text-sky-300">
          {formatStatReadout(upgrade.stat)}
        </span>
        {!upgrade.maxed && (
          <span
            className={
              canAfford ? "font-bold text-emerald-300" : "text-slate-400"
            }
          >
            {formatCompact(upgrade.cost)} CR
          </span>
        )}
      </div>
    </button>
  );
}
