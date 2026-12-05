import {
  HULL_PROFILES,
  getShipLevelUpCost,
  getPermUpgradeCost,
  getPrestigeMultipliers,
} from "../engine/MetaProgression";

export function DrydockModal({
  roundSummary,
  meta,
  onUpgradeShip,
  onBuyPerm,
  onSelectHull,
  onPrestige,
  onNextRound,
}) {
  const levelUpCost = getShipLevelUpCost(meta.shipLevel);
  const canLevelUp = meta.gems >= levelUpCost;
  const pendingCores = roundSummary?.pendingCores || 0;
  const canPrestige = pendingCores >= 5;

  const currentMults = getPrestigeMultipliers(meta.quantumCores || 0);
  const nextMults = getPrestigeMultipliers(
    (meta.quantumCores || 0) + pendingCores
  );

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
          <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-fuchsia-400/40 bg-fuchsia-950/60 px-3.5 py-1 font-mono text-xs font-bold text-fuchsia-300">
            <span>+{roundSummary.gemsEarned} GEMS</span>
            <span className="text-slate-500">|</span>
            <span className="text-white">BANK: {meta.gems} GEMS</span>
            <span className="text-slate-500">|</span>
            <span className="text-amber-300">LOADOUT KEPT</span>
          </div>
        </div>

        {/* Quantum Core Prestige Card */}
        <div className="mt-3.5 rounded-xl border border-amber-400/45 bg-gradient-to-br from-amber-950/50 via-slate-950 to-slate-950 p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] font-bold tracking-wider text-amber-400">
                PRESTIGE RANK {meta.prestigeCount || 0} •{" "}
                {meta.quantumCores || 0} CORES BANKED
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-200 tabular-nums">
                EARNINGS:{" "}
                <span className="font-bold text-emerald-300">
                  {currentMults.creditMult}x CR
                </span>
                {pendingCores > 0 && (
                  <span className="text-amber-300">
                    {" "}
                    → {nextMults.creditMult}x
                  </span>
                )}{" "}
                • DMG:{" "}
                <span className="font-bold text-cyan-300">
                  {currentMults.damageMult}x
                </span>
                {pendingCores > 0 && (
                  <span className="text-amber-300">
                    {" "}
                    → {nextMults.damageMult}x
                  </span>
                )}
              </div>
              <div className="mt-1 font-mono text-[10px] leading-snug text-slate-400">
                Resets to Round 1 & base CR upgrades. Keeps Cores, Gems, Ship
                LV, Hulls & Codex Kills.
              </div>
            </div>

            <button
              disabled={!canPrestige}
              onClick={onPrestige}
              className={`shrink-0 rounded-xl px-3 py-2 text-center font-mono text-xs font-bold transition ${
                canPrestige
                  ? "bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/25 hover:bg-amber-300 active:scale-95"
                  : "bg-slate-800 text-slate-500"
              }`}
            >
              PRESTIGE
              <div className="text-[10px]">
                {canPrestige
                  ? `+${pendingCores} CORES`
                  : `NEED 5 (${pendingCores}/5)`}
              </div>
            </button>
          </div>
        </div>

        {/* Ship Chassis Level-Up Card */}
        <div className="mt-3 rounded-xl border border-cyan-500/35 bg-slate-950/85 p-3">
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
              desc: "+50 Starting CR on Prestige",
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

        {/* Continue Round CTA */}
        <button
          onClick={onNextRound}
          className="font-display mt-4 w-full rounded-xl bg-cyan-400 py-3 text-sm font-black tracking-widest text-slate-950 shadow-lg shadow-cyan-400/25 transition hover:bg-cyan-300 active:scale-[0.98]"
        >
          CONTINUE TO ROUND {roundSummary.round + 1}
        </button>
      </div>
    </div>
  );
}
