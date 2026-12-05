import {
  HULL_PROFILES,
  getShipLevelUpCost,
  getPermUpgradeCost,
} from "../engine/MetaProgression";

export function DrydockModal({
  roundSummary,
  meta,
  onUpgradeShip,
  onBuyPerm,
  onSelectHull,
  onNextRound,
}) {
  const levelUpCost = getShipLevelUpCost(meta.shipLevel);
  const canLevelUp = meta.gems >= levelUpCost;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-cyan-400/40 bg-slate-900/95 p-4 shadow-2xl">
        {/* Round Clear Header */}
        <div className="text-center">
          <div className="font-mono text-[10px] tracking-[0.25em] text-emerald-400">
            SECTOR CONTRACT COMPLETE
          </div>
          <h2 className="font-display mt-0.5 text-2xl font-black text-white">
            ROUND {roundSummary.round} CLEARED
          </h2>
          <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-fuchsia-400/40 bg-fuchsia-950/60 px-3.5 py-1 font-mono text-xs font-bold text-fuchsia-300">
            <span>+{roundSummary.gemsEarned} GEMS</span>
            <span className="text-slate-400">|</span>
            <span className="text-white">BANK: {meta.gems} GEMS</span>
          </div>
        </div>

        {/* Ship Chassis Level-Up Card */}
        <div className="mt-4 rounded-xl border border-cyan-500/35 bg-slate-950/85 p-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono text-[10px] text-cyan-400">
                CHASSIS RATING
              </div>
              <div className="font-display text-lg font-extrabold text-white">
                SHIP LEVEL {meta.shipLevel}
              </div>
              <div className="font-mono text-[11px] text-slate-400">
                +20 Base Shield • +35 Start CR • Higher Base Tech
              </div>
            </div>
            <button
              disabled={!canLevelUp}
              onClick={onUpgradeShip}
              className={`rounded-xl px-3.5 py-2.5 font-mono text-xs font-bold transition ${
                canLevelUp
                  ? "bg-fuchsia-500 text-slate-950 shadow-lg shadow-fuchsia-500/30 hover:bg-fuchsia-400"
                  : "bg-slate-800 text-slate-500"
              }`}
            >
              LEVEL UP
              <div className="text-[10px]">{levelUpCost} GEMS</div>
            </button>
          </div>
        </div>

        {/* Hull Class Selector */}
        <div className="mt-3">
          <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
            ACTIVE HULL CHASSIS
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {Object.values(HULL_PROFILES).map((hull) => {
              const unlocked = meta.shipLevel >= hull.unlockLevel;
              const selected = meta.selectedHull === hull.id;
              return (
                <button
                  key={hull.id}
                  disabled={!unlocked}
                  onClick={() => onSelectHull(hull.id)}
                  className={`rounded-xl border p-2 text-left font-mono transition ${
                    selected
                      ? "border-cyan-400 bg-cyan-950/70 text-white"
                      : unlocked
                      ? "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-500"
                      : "border-slate-800/70 bg-slate-950/40 text-slate-600"
                  }`}
                >
                  <div className="text-[10px] font-bold">{hull.name}</div>
                  <div className="mt-1 text-[9px] leading-tight">
                    {unlocked
                      ? hull.desc
                      : `UNLOCKS AT SHIP LV ${hull.unlockLevel}`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Permanent Gem Refits */}
        <div className="mt-3 space-y-1.5">
          <div className="font-mono text-[10px] tracking-wider text-slate-400">
            PERMANENT GEM REFITS
          </div>
          {[
            {
              key: "startingCr",
              label: "REACTOR CAPACITOR",
              desc: "+50 Starting CR per round",
            },
            {
              key: "chassisArmor",
              label: "ABLATIVE PLATING",
              desc: "+25 Base Max Shield",
            },
            {
              key: "gemMagnet",
              label: "QUANTUM EXTRACTOR",
              desc: "+10% Gems earned per round",
            },
          ].map(({ key, label, desc }) => {
            const rank = meta.permanentUpgrades[key] || 0;
            const cost = getPermUpgradeCost(key, rank);
            const afford = meta.gems >= cost;
            return (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2 font-mono"
              >
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {label} <span className="text-cyan-400">LV {rank}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">{desc}</div>
                </div>
                <button
                  disabled={!afford}
                  onClick={() => onBuyPerm(key)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                    afford
                      ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                      : "bg-slate-800 text-slate-500"
                  }`}
                >
                  {cost} GEMS
                </button>
              </div>
            );
          })}
        </div>

        {/* Launch Next Round CTA */}
        <button
          onClick={onNextRound}
          className="font-display mt-4 w-full rounded-xl bg-cyan-400 py-3 text-sm font-black tracking-widest text-slate-950 shadow-lg shadow-cyan-400/25 transition hover:bg-cyan-300 active:scale-[0.98]"
        >
          LAUNCH ROUND {roundSummary.round + 1}
        </button>
      </div>
    </div>
  );
}
