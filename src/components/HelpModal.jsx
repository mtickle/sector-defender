import { ECONOMY_RULES } from "../engine/GameBalanceConfig";

export function HelpModal({ onClose }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-cyan-500/40 bg-slate-900/95 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div>
            <div className="font-mono text-[10px] font-bold tracking-[0.25em] text-cyan-400">
              TACTICAL FIELD MANUAL
            </div>
            <h2 className="font-display text-lg font-black tracking-wide text-white">
              HOW TO COMMAND
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs font-bold text-slate-300 transition hover:border-cyan-400 hover:text-white"
            aria-label="Close help manual"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-3.5 overflow-y-auto p-4 font-mono text-xs leading-relaxed text-slate-300">
          {/* 1. Core Loop */}
          <section className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3">
            <h3 className="text-[11px] font-bold tracking-wider text-cyan-300">
              1. AUTONOMOUS DEFENSE &amp; COMMAND
            </h3>
            <p className="mt-1 text-[11px] text-slate-300">
              Your ship&apos;s onboard tactical AI automatically tracks
              hostiles, calculates projectile lead, and fires your railgun and
              heavy weapons. You act as Sector Commander—allocating resources,
              managing threat priority through upgrades, and salvaging drift
              crates.
            </p>
          </section>

          {/* 2. Active Field Controls */}
          <section className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3">
            <h3 className="text-[11px] font-bold tracking-wider text-amber-300">
              2. FIELD INTERACTIONS &amp; COMBO
            </h3>
            <ul className="mt-1.5 space-y-1.5 text-[11px]">
              <li>
                <span className="font-bold text-fuchsia-300">
                  Tap Drift Supply Pods:
                </span>{" "}
                Your turret AI ignores drifting Gem and Credit pods. Tap them
                directly on the radar before they drift off-screen to claim
                instant bounties.
              </li>
              <li>
                <span className="font-bold text-sky-300">EMP Shockwave:</span>{" "}
                Trigger the EMP button when swarmed to wipe nearby hazards and
                stagger incoming waves ({ECONOMY_RULES.empCooldownSeconds}s
                cooldown).
              </li>
              <li>
                <span className="font-bold text-amber-300">
                  Combo Multiplier (Up to 5.0x):
                </span>{" "}
                Rapidly destroying high-value targets (50+ pts) builds your
                score multiplier. Letting the timer lapse resets it to 1.0x.
              </li>
            </ul>
          </section>

          {/* 3. Currencies & Progression */}
          <section className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3">
            <h3 className="text-[11px] font-bold tracking-wider text-emerald-300">
              3. ECONOMY &amp; DRYDOCK UPGRADES
            </h3>
            <ul className="mt-1.5 space-y-1.5 text-[11px]">
              <li>
                <span className="font-bold text-emerald-400">
                  Credits (CR):
                </span>{" "}
                Earned from kills during a run. Spent in the bottom 2x2 Dock on{" "}
                <span className="text-slate-100">
                  Fire Rate, Damage, Turn Speed, and Shield Cap
                </span>
                . Resets each run (unspent CR grants bonus Gems on round clear).
              </li>
              <li>
                <span className="font-bold text-fuchsia-400">Gems:</span>{" "}
                Persistent currency earned by clearing rounds and tapping Gem
                pods. Spent in Drydock between rounds to unlock permanent{" "}
                <span className="text-slate-100">Heavy Weapons</span>{" "}
                (Multi-Gun, Seekers, Patriot, Tesla), upgrade your{" "}
                <span className="text-slate-100">Ship Chassis</span>, and unlock
                new Hulls.
              </li>
              <li>
                <span className="font-bold text-amber-300">Quantum Cores:</span>{" "}
                Earned from cleared rounds and cumulative run Credits. Banked on{" "}
                <span className="text-slate-100">Prestige</span> (requires{" "}
                {ECONOMY_RULES.minCoresToPrestige}+ Cores) for permanent Damage
                &amp; Credit multipliers and Core Lab automation tech.
              </li>
            </ul>
          </section>

          {/* 4. Waves & Special Events */}
          <section className="rounded-xl border border-slate-800/90 bg-slate-950/70 p-3">
            <h3 className="text-[11px] font-bold tracking-wider text-rose-300">
              4. SECTOR HAZARDS &amp; EVENTS
            </h3>
            <ul className="mt-1.5 space-y-1.5 text-[11px]">
              <li>
                <span className="font-bold text-rose-300">
                  Red Alert Meteor Showers (Every{" "}
                  {ECONOMY_RULES.bonusMeteorRoundInterval} Rounds):
                </span>{" "}
                A {ECONOMY_RULES.bonusMeteorDurationSeconds}-second invulnerable
                bonus round. Your ship takes zero damage—rack up as many meteor
                kills as possible for bonus Credits!
              </li>
              <li>
                <span className="font-bold text-indigo-300">
                  Enemy Escalation &amp; Difficulty:
                </span>{" "}
                Pirate shooters and capital threats appear in deeper rounds once
                your defenses are ready. Adjust the{" "}
                <span className="text-slate-100">
                  DIFF (0–{ECONOMY_RULES.maxDifficulty})
                </span>{" "}
                slider anytime to scale enemy intensity and Gem payouts.
              </li>
            </ul>
          </section>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 p-3">
          <button
            onClick={onClose}
            className="font-display w-full rounded-xl bg-cyan-400 py-2.5 text-xs font-black tracking-widest text-slate-950 transition hover:bg-cyan-300 active:scale-[0.98]"
          >
            RETURN TO BRIDGE
          </button>
        </div>
      </div>
    </div>
  );
}
