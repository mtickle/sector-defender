import { useEffect, useRef, useState } from "react";
import { AudioSynth } from "./engine/AudioSynth";
import { SectorSimulation } from "./engine/SectorSimulation";
import { TacticalTriageAI } from "./engine/TacticalTriageAI";
import { SectorCanvas } from "./components/SectorCanvas";

const UPGRADE_META = [
  { key: "fireRate", hotkey: "1", title: "FIRE RATE" },
  { key: "damage", hotkey: "2", title: "DAMAGE" },
  { key: "turnSpeed", hotkey: "3", title: "TURN SPD" },
  { key: "shield", hotkey: "4", title: "SHIELD CAP" },
];

const CORE_UPGRADES = [
  { key: "fireRate", hotkey: "1", title: "FIRE RATE" },
  { key: "damage", hotkey: "2", title: "DAMAGE" },
  { key: "turnSpeed", hotkey: "3", title: "TURN SPD" },
  { key: "shield", hotkey: "4", title: "SHIELD CAP" },
];

const ARSENAL_UPGRADES = [
  { key: "multiGun", hotkey: "5", title: "MULTI-GUN" },
  { key: "missiles", hotkey: "6", title: "SEEKERS" },
  { key: "tesla", hotkey: "7", title: "TESLA ARC" },
];

export default function App() {
  const audioRef = useRef(null);
  const simRef = useRef(null);
  const aiRef = useRef(null);

  if (!audioRef.current) audioRef.current = new AudioSynth();
  if (!simRef.current) simRef.current = new SectorSimulation(audioRef.current);
  if (!aiRef.current) aiRef.current = new TacticalTriageAI();

  const [aiEnabled, setAiEnabled] = useState(true);
  const [policy, setPolicy] = useState("BALANCED");
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState(() => simRef.current.getHudState());
  const [levelBanner, setLevelBanner] = useState(null);
  const [postMortem, setPostMortem] = useState(null);

  // Wire wave-up and game-over callbacks
  useEffect(() => {
    const sim = simRef.current;
    let bannerTimer;

    sim.onWaveUp = (info) => {
      setLevelBanner({ ...info, key: Date.now() });
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => setLevelBanner(null), 3000);
    };

    sim.onGameOver = (report) => {
      setPostMortem(report);
    };

    // Sync React HUD state at 15Hz (decoupled from 60fps canvas loop)
    const hudInterval = setInterval(() => {
      setHud(sim.getHudState());
    }, 66);

    return () => {
      clearTimeout(bannerTimer);
      clearInterval(hudInterval);
    };
  }, []);

  // Keyboard shortcuts (1-4 upgrades, E for EMP)
  useEffect(() => {
    const onKeyDown = (e) => {
      const sim = simRef.current;
      if (!sim) return;
      if (e.key === "1") sim.buyUpgrade("fireRate");
      if (e.key === "2") sim.buyUpgrade("damage");
      if (e.key === "3") sim.buyUpgrade("turnSpeed");
      if (e.key === "4") sim.buyUpgrade("shield");
      if (e.key === "5") sim.buyUpgrade("multiGun");
      if (e.key === "6") sim.buyUpgrade("missiles");
      if (e.key === "7") sim.buyUpgrade("tesla");
      if (e.key.toLowerCase() === "e") {
        sim.applyCommand({ triggerEmp: true }, 0);
      }
      setHud(sim.getHudState());
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handlePolicyChange = (nextPolicy) => {
    setPolicy(nextPolicy);
    aiRef.current.setPolicy(nextPolicy);
  };

  const handleRedeploy = () => {
    simRef.current.reset();
    setPostMortem(null);
    setLevelBanner(null);
    setHud(simRef.current.getHudState());
  };

  const shieldPct = Math.round((hud.shield / Math.max(1, hud.maxShield)) * 100);

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#050811] text-slate-100">
      {/* FULL-SCREEN RADAR CANVAS LAYER */}
      <div className="absolute inset-0 z-0">
        <SectorCanvas
          simRef={simRef}
          aiRef={aiRef}
          aiEnabled={aiEnabled}
          lockedTarget={aiRef.current?.lockedTarget}
        />
      </div>

      {/* COMPACT TOP TELEMETRY HUD */}
      <header className="relative z-10 mx-auto w-full max-w-2xl px-3 pt-2.5">
        <div className="rounded-xl border border-cyan-500/25 bg-slate-950/80 px-3 py-2 backdrop-blur-md">
          <div className="grid grid-cols-3 items-center gap-2 font-mono tabular-nums">
            <div>
              <div className="text-[10px] tracking-widest text-slate-400">
                SCORE
              </div>
              <div className="font-display text-base font-extrabold text-cyan-300 sm:text-lg">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] tracking-widest text-slate-400">
                CREDITS
              </div>
              <div className="font-display text-base font-extrabold text-emerald-400 sm:text-lg">
                {hud.credits.toLocaleString()} CR
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] tracking-widest text-slate-400">
                COMBO
              </div>
              <div className="font-display text-base font-extrabold text-amber-400 sm:text-lg">
                {hud.combo.toFixed(1)}x
              </div>
            </div>
          </div>

          {/* Shield & Wave Progress Bar */}
          <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-1.5 font-mono text-[11px] tabular-nums">
            <span
              className={
                shieldPct < 30
                  ? "font-bold text-rose-400 animate-pulse"
                  : "text-sky-300"
              }
            >
              SHIELD {hud.shield}/{hud.maxShield}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-indigo-300">
                WAVE {hud.wave} ({hud.wavePct}%)
              </span>
              <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400 transition-all duration-150"
                  style={{ width: `${hud.wavePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* CONTROL BAR: AI TOGGLE, POLICY & EMP */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[11px]">
          <button
            onClick={() => setAiEnabled((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 font-bold tracking-wider transition ${
              aiEnabled
                ? "border-emerald-400/50 bg-emerald-950/75 text-emerald-300"
                : "border-amber-400/60 bg-amber-950/75 text-amber-300"
            }`}
          >
            {aiEnabled ? "● AI: AUTO" : "● MANUAL"}
          </button>

          {aiEnabled && (
            <div className="flex rounded-lg border border-slate-700/80 bg-slate-950/80 p-0.5">
              {["BALANCED", "GREEDY", "SURVIVAL"].map((p) => (
                <button
                  key={p}
                  onClick={() => handlePolicyChange(p)}
                  className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                    policy === p
                      ? "bg-cyan-500/25 text-cyan-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              disabled={!hud.empReady}
              onClick={() => {
                simRef.current.applyCommand({ triggerEmp: true }, 0);
                setHud(simRef.current.getHudState());
              }}
              className={`rounded-lg border px-2.5 py-1.5 font-bold transition ${
                hud.empReady
                  ? "border-cyan-400/60 bg-cyan-950/80 text-cyan-200 hover:bg-cyan-900/80"
                  : "border-slate-800 bg-slate-950/60 text-slate-500"
              }`}
            >
              {hud.empReady ? "EMP READY" : `EMP ${hud.empCooldown}s`}
            </button>

            <button
              onClick={() => setMuted(audioRef.current.toggleMute())}
              className="rounded-lg border border-slate-700/80 bg-slate-950/80 px-2 py-1.5 text-slate-300"
              aria-label="Toggle audio"
            >
              {muted ? "🔇" : "🔊"}
            </button>
          </div>
        </div>
      </header>

      {/* NON-BLOCKING 3.0s ZOOM-IN / ZOOM-OUT LEVEL-UP BANNER */}
      {levelBanner && (
        <div
          key={levelBanner.key}
          className="pointer-events-none fixed inset-x-0 top-32 z-20 flex justify-center px-4"
        >
          <div className="animate-levelup w-full max-w-xs overflow-hidden rounded-xl border border-cyan-400/70 bg-slate-950/90 px-4 py-3 text-center shadow-[0_0_30px_rgba(34,211,238,0.3)] backdrop-blur-md">
            <div className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">
              SECTOR CLEARED
            </div>
            <div className="font-display mt-0.5 text-xl font-black tracking-wider text-white">
              WAVE {levelBanner.wave}
            </div>
            <div className="mt-1 font-mono text-xs text-emerald-300">
              +{levelBanner.waveBonus.toLocaleString()} PTS • +
              {levelBanner.crBonus} CR
            </div>
            <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="animate-shrink-3s h-full bg-gradient-to-r from-cyan-400 to-emerald-400" />
            </div>
          </div>
        </div>
      )}

      {/* SPACER */}
      <div className="flex-1" />

      {/* BOTTOM 4-PANEL GLOWING CREDIT UPGRADE DOCK */}
      <footer className="relative z-10 mx-auto w-full max-w-2xl space-y-1.5 px-3 pb-2.5">
        {/* Row 1: Heavy Weapons Arsenal */}
        <div className="grid grid-cols-3 gap-1.5">
          {ARSENAL_UPGRADES.map(({ key, hotkey, title }) => {
            const u = hud.upgrades[key];
            const canAfford =
              !u.maxed && hud.credits >= u.cost && !hud.gameOver;
            return (
              <button
                key={key}
                disabled={u.maxed}
                onClick={() => {
                  if (simRef.current.buyUpgrade(key)) {
                    setHud(simRef.current.getHudState());
                  }
                }}
                className={`flex flex-col justify-between rounded-xl border px-2.5 py-1.5 text-left font-mono transition active:scale-[0.98] ${
                  u.maxed
                    ? "border-cyan-500/40 bg-cyan-950/40"
                    : canAfford
                    ? "border-amber-400/90 bg-amber-950/65 shadow-[0_0_18px_rgba(251,191,36,0.28)]"
                    : "border-slate-800/90 bg-slate-950/80 opacity-75"
                }`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-amber-200">
                    [{hotkey}] {title}
                  </span>
                  <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] text-amber-300">
                    {u.maxed ? "MAX" : `LV ${u.level}`}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="font-semibold text-sky-300">{u.stat}</span>
                  {!u.maxed && (
                    <span
                      className={
                        canAfford
                          ? "font-bold text-amber-300"
                          : "text-slate-400"
                      }
                    >
                      {u.cost.toLocaleString()} CR
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Row 2: Core Ship Systems */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {CORE_UPGRADES.map(({ key, hotkey, title }) => {
            const u = hud.upgrades[key];
            const canAfford =
              !u.maxed && hud.credits >= u.cost && !hud.gameOver;
            return (
              <button
                key={key}
                disabled={u.maxed}
                onClick={() => {
                  if (simRef.current.buyUpgrade(key)) {
                    setHud(simRef.current.getHudState());
                  }
                }}
                className={`flex flex-col justify-between rounded-xl border px-2.5 py-1.5 text-left font-mono transition active:scale-[0.98] ${
                  u.maxed
                    ? "border-cyan-500/40 bg-cyan-950/40"
                    : canAfford
                    ? "border-emerald-400/80 bg-emerald-950/70 shadow-[0_0_18px_rgba(16,185,129,0.28)]"
                    : "border-slate-800/90 bg-slate-950/80 opacity-75"
                }`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-slate-200">
                    [{hotkey}] {title}
                  </span>
                  <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] text-cyan-300">
                    {u.maxed ? "MAX" : `LV ${u.level}`}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums">
                  <span className="font-semibold text-sky-300">{u.stat}</span>
                  {!u.maxed && (
                    <span
                      className={
                        canAfford
                          ? "font-bold text-emerald-300"
                          : "text-slate-400"
                      }
                    >
                      {u.cost.toLocaleString()} CR
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </footer>

      {/* TACTICAL POST-MORTEM MODAL */}
      {postMortem && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-rose-500/50 bg-slate-900/95 p-5 text-center shadow-2xl">
            <div className="font-mono text-xs tracking-[0.25em] text-rose-400">
              CORE BREACH DETECTED
            </div>
            <h2 className="font-display mt-1 text-2xl font-black text-white">
              SECTOR LOST
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-left font-mono text-xs tabular-nums">
              <div>
                <div className="text-[10px] text-slate-400">FINAL SCORE</div>
                <div className="font-bold text-cyan-300">
                  {postMortem.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">WAVE REACHED</div>
                <div className="font-bold text-indigo-300">
                  WAVE {postMortem.wave}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">
                  TARGETS CLEARED
                </div>
                <div className="font-bold text-slate-200">
                  {postMortem.kills}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">
                  TRIAGE EFFICIENCY
                </div>
                <div className="font-bold text-amber-300">
                  {postMortem.triageRatio}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">ACCURACY</div>
                <div className="font-bold text-sky-300">
                  {postMortem.accuracy}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">CREDITS EARNED</div>
                <div className="font-bold text-emerald-400">
                  {postMortem.creditsEarned.toLocaleString()} CR
                </div>
              </div>
            </div>

            <button
              onClick={handleRedeploy}
              className="font-display mt-5 w-full rounded-xl bg-cyan-500 py-3 text-sm font-extrabold tracking-widest text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-400 active:scale-[0.98]"
            >
              REDEPLOY TURRET
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
