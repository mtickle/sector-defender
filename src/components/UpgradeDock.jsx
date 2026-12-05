const ARSENAL_UPGRADES = [
  { key: "multiGun", hotkey: "5", title: "MULTI-GUN" },
  { key: "missiles", hotkey: "6", title: "SEEKERS" },
  { key: "tesla", hotkey: "7", title: "TESLA ARC" },
];

const CORE_UPGRADES = [
  { key: "fireRate", hotkey: "1", title: "FIRE RATE" },
  { key: "damage", hotkey: "2", title: "DAMAGE" },
  { key: "turnSpeed", hotkey: "3", title: "TURN SPD" },
  { key: "shield", hotkey: "4", title: "SHIELD CAP" },
];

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

function formatStatReadout(stat) {
  if (typeof stat !== "string") return stat;
  return stat.replace(/^(\d+(?:\.\d+)?)/, (_, digits) =>
    formatCompact(Number(digits))
  );
}

export function UpgradeDock({ hud, onBuyUpgrade }) {
  const isLocked = hud.gameOver || hud.roundComplete;

  return (
    <footer className="relative z-10 mx-auto w-full max-w-2xl space-y-1.5 px-3 pb-2.5">
      <div className="grid grid-cols-3 gap-1.5">
        {ARSENAL_UPGRADES.map(({ key, hotkey, title }) => (
          <UpgradeCard
            key={key}
            hotkey={hotkey}
            title={title}
            upgrade={hud.upgrades[key]}
            credits={hud.credits}
            disabled={isLocked}
            accent="amber"
            onBuy={() => onBuyUpgrade(key)}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {CORE_UPGRADES.map(({ key, hotkey, title }) => (
          <UpgradeCard
            key={key}
            hotkey={hotkey}
            title={title}
            upgrade={hud.upgrades[key]}
            credits={hud.credits}
            disabled={isLocked}
            accent="emerald"
            onBuy={() => onBuyUpgrade(key)}
          />
        ))}
      </div>
    </footer>
  );
}

function UpgradeCard({
  hotkey,
  title,
  upgrade,
  credits,
  disabled,
  accent,
  onBuy,
}) {
  const canAfford = !upgrade.maxed && credits >= upgrade.cost && !disabled;

  const activeStyles =
    accent === "amber"
      ? "border-amber-400/90 bg-amber-950/65 shadow-[0_0_18px_rgba(251,191,36,0.28)]"
      : "border-emerald-400/80 bg-emerald-950/70 shadow-[0_0_18px_rgba(16,185,129,0.28)]";

  const titleColor = accent === "amber" ? "text-amber-200" : "text-slate-200";
  const badgeColor = accent === "amber" ? "text-amber-300" : "text-cyan-300";
  const costColor = accent === "amber" ? "text-amber-300" : "text-emerald-300";

  return (
    <button
      disabled={upgrade.maxed || disabled}
      onClick={onBuy}
      className={`flex flex-col justify-between rounded-xl border px-2.5 py-1.5 text-left font-mono transition active:scale-[0.98] ${
        upgrade.maxed
          ? "border-cyan-500/40 bg-cyan-950/40"
          : canAfford
          ? activeStyles
          : "border-slate-800/90 bg-slate-950/80 opacity-75"
      }`}
    >
      <div className="flex items-center justify-between gap-1 text-[10px] whitespace-nowrap">
        <span className={`truncate font-bold ${titleColor}`}>
          [{hotkey}] {title}
        </span>
        <span
          className={`shrink-0 rounded bg-slate-800 px-1 py-0.5 text-[9px] ${badgeColor}`}
        >
          {upgrade.maxed ? "MAX" : `LV ${upgrade.level}/${upgrade.maxLevel}`}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-1 text-[11px] tabular-nums whitespace-nowrap">
        <span className="font-semibold text-sky-300">
          {formatStatReadout(upgrade.stat)}
        </span>
        {!upgrade.maxed && (
          <span
            className={canAfford ? `font-bold ${costColor}` : "text-slate-400"}
          >
            {formatCompact(upgrade.cost)} CR
          </span>
        )}
      </div>
    </button>
  );
}
