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
    <footer className="relative z-10 mx-auto w-full max-w-2xl space-y-1.5 px-2.5 pb-2.5">
      {/* Compact Read-Only Equipped Heavy Weapons Strip */}
      <div className="grid grid-cols-4 gap-1 font-mono text-[9px]">
        {EQUIPPED_WEAPONS.map(({ key, label }) => {
          const w = hud.upgrades?.[key];
          const online = (w?.level || 0) > 0;
          return (
            <div
              key={key}
              className={`flex items-center justify-between rounded-lg border px-2 py-1 whitespace-nowrap ${
                online
                  ? "border-amber-500/35 bg-amber-950/35 text-amber-200"
                  : "border-slate-800/80 bg-slate-950/75 text-slate-500"
              }`}
            >
              <span className="font-bold text-sm">{label}</span>
              <span className="truncate font-semibold text-sm">
                {w?.stat || "OFF"}
              </span>
            </div>
          );
        })}
      </div>

      {/* 2x2 Tactical Credit Upgrade Grid */}
      <div className="grid grid-cols-2 gap-1.5">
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
      className={`flex flex-col justify-between rounded-xl border px-3 py-2 text-left font-mono transition active:scale-[0.98] ${
        upgrade.maxed
          ? "border-cyan-500/40 bg-cyan-950/40"
          : canAfford
          ? "border-emerald-400/80 bg-emerald-950/70 shadow-[0_0_18px_rgba(16,185,129,0.28)]"
          : "border-slate-800/90 bg-slate-950/80 opacity-75"
      }`}
    >
      <div className="flex items-center justify-between gap-1 text-[10px] whitespace-nowrap">
        <span className="font-bold text-slate-200 text-sm">{title}</span>
        <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-sm text-cyan-300">
          {upgrade.maxed ? "MAX" : `LV ${upgrade.level}/${upgrade.maxLevel}`}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-1 text-sm tabular-nums whitespace-nowrap">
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
