import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AudioSynth } from "../engine/AudioSynth";
import { SectorSimulation } from "../engine/SectorSimulation";
import { TacticalTriageAI } from "../engine/TacticalTriageAI";
import { getRecommendedDrydockUpgrade } from "../engine/drydockRecommendations";
import { musicController } from "@audio/MusicController";
import {
  HULL_PROFILES,
  loadMeta,
  saveMeta,
  resetMeta,
  getShipLevelUpCost,
  getPermUpgradeCost,
  getWeaponUpgradeCost,
  getQuantumTechCost,
  isQuantumTechUnlocked,
  MARKETPLACE_EXCHANGES,
  getMarketplaceExchangeCost,
  createEmptyMarketplaceCounts,
} from "../engine/MetaProgression";

const HOTKEY_MAP = {
  1: "fireRate",
  2: "damage",
  3: "turnSpeed",
  4: "shield",
};

const AUTO_LAUNCH_SECONDS = 10;

export function useSectorGame() {
  const [meta, setMeta] = useState(() => loadMeta());
  const audioRef = useRef(null);
  const simRef = useRef(null);
  const aiRef = useRef(null);

  if (!audioRef.current) audioRef.current = new AudioSynth();
  if (!simRef.current) {
    simRef.current = new SectorSimulation(audioRef.current, meta);
  }
  if (!aiRef.current) aiRef.current = new TacticalTriageAI();

  const [hud, setHud] = useState(() => simRef.current.getHudState());
  const [roundSummary, setRoundSummary] = useState(null);
  const [postMortem, setPostMortem] = useState(null);
  const [drydockOpen, setDrydockOpen] = useState(false);
  const [autoLaunchSec, setAutoLaunchSec] = useState(AUTO_LAUNCH_SECONDS);
  const [autoLaunchPaused, setAutoLaunchPaused] = useState(false);

  const metaRef = useRef(meta);
  metaRef.current = meta;

  const roundSummaryRef = useRef(roundSummary);
  roundSummaryRef.current = roundSummary;

  const postMortemRef = useRef(postMortem);
  postMortemRef.current = postMortem;

  const hudRef = useRef(hud);
  hudRef.current = hud;

  const syncHud = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    setHud(sim.getHudState());
    if (sim.meta && sim.meta.gems !== metaRef.current.gems) {
      const updated = saveMeta({ ...sim.meta });
      metaRef.current = updated;
      setMeta(updated);
    }
  }, []);

  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem("sector_defender_muted") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    musicController.setMuted(muted);
    try {
      localStorage.setItem("sector_defender_muted", muted ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }, [muted]);

  const toggleMute = useCallback(() => {
    musicController.unlock();
    setMuted((prev) => !prev);
  }, []);

  useEffect(() => {
    const sim = simRef.current;

    sim.onRoundComplete = (summary) => {
      setMeta((prev) => {
        const currentGems = sim.meta?.gems ?? prev.gems;
        const updated = saveMeta({
          ...prev,
          gems: currentGems + summary.gemsEarned,
          highestRound: Math.max(prev.highestRound || 1, summary.round + 1),
          lifetimeKillsByKind: sim.getLifetimeKillsSnapshot(),
        });
        sim.meta = updated;
        metaRef.current = updated;
        return updated;
      });
      setRoundSummary(summary);
      setDrydockOpen(true);
      setAutoLaunchSec(AUTO_LAUNCH_SECONDS);
      setAutoLaunchPaused(Boolean(summary?.fromLoss));
      syncHud();
    };

    sim.onGameOver = (report) => {
      setMeta((prev) => {
        const currentGems = sim.meta?.gems ?? prev.gems;
        const updated = saveMeta({
          ...prev,
          gems: currentGems,
          lifetimeKillsByKind: sim.getLifetimeKillsSnapshot(),
        });
        sim.meta = updated;
        metaRef.current = updated;
        return updated;
      });
      setPostMortem(report);
      setAutoLaunchPaused(true);
      syncHud();
    };

    const hudInterval = setInterval(syncHud, 66);
    return () => clearInterval(hudInterval);
  }, [syncHud]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const sim = simRef.current;
      if (
        !sim ||
        sim.paused ||
        roundSummaryRef.current ||
        postMortemRef.current
      ) {
        return;
      }

      const upgradeKey = HOTKEY_MAP[e.key];
      if (upgradeKey) {
        sim.buyUpgrade(upgradeKey);
        syncHud();
      } else if (e.key.toLowerCase() === "e") {
        sim.applyCommand({ triggerEmp: true }, 0);
        syncHud();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [syncHud]);

  const actions = useMemo(
    () => ({
      exchangeCurrency: (exchangeId) => {
        const offer = MARKETPLACE_EXCHANGES?.[exchangeId];
        const sim = simRef.current;
        const currentMeta = metaRef.current;
        if (!offer || !sim) return false;

        const currentCount = currentMeta.marketplaceCounts?.[exchangeId] || 0;
        const cost = getMarketplaceExchangeCost(exchangeId, currentCount);

        const availableCr = sim.credits || 0;
        const availableGems = currentMeta.gems || 0;
        if (availableCr < cost.credits || availableGems < cost.gems) {
          return false;
        }

        if (cost.credits > 0) {
          sim.credits = Math.max(0, availableCr - cost.credits);
        }

        const nextMeta = saveMeta({
          ...currentMeta,
          gems: availableGems - cost.gems + (offer.receiveGems || 0),
          quantumCores:
            (currentMeta.quantumCores || 0) + (offer.receiveCores || 0),
          marketplaceCounts: {
            ...createEmptyMarketplaceCounts(),
            ...(currentMeta.marketplaceCounts || {}),
            [exchangeId]: currentCount + 1,
          },
        });

        metaRef.current = nextMeta;
        setMeta(nextMeta);
        sim.meta = nextMeta;
        audioRef.current?.playUpgrade();
        syncHud();
        return true;
      },

      setDifficulty: (nextLevel) => {
        const clamped = Math.max(0, Math.min(20, Number(nextLevel)));
        setMeta((prev) => {
          const nextMeta = saveMeta({ ...prev, difficulty: clamped });
          metaRef.current = nextMeta;
          if (simRef.current) simRef.current.meta = nextMeta;
          return nextMeta;
        });
        syncHud();
      },

      setPaused: (paused) => {
        if (simRef.current) {
          simRef.current.paused = Boolean(paused);
        }
        syncHud();
      },

      openDrydock: (round) => {
        const currentPostMortem = postMortemRef.current;
        const currentHud = hudRef.current;
        const targetRound =
          round ?? currentPostMortem?.round ?? currentHud.round;
        setRoundSummary(
          (prev) =>
            prev ?? {
              round: targetRound,
              kills: currentPostMortem?.kills ?? 0,
              target: currentHud.roundKillTarget ?? 0,
              score: currentPostMortem?.score ?? 0,
              gemsEarned: 0,
              fromLoss: Boolean(currentPostMortem),
            }
        );
        setDrydockOpen(true);
        setAutoLaunchPaused(true);
      },

      closeDrydock: () => {
        setDrydockOpen(false);
      },

      newGame: () => {
        const freshMeta = resetMeta();
        metaRef.current = freshMeta;
        setMeta(freshMeta);
        setRoundSummary(null);
        setPostMortem(null);
        setDrydockOpen(false);
        setAutoLaunchSec(AUTO_LAUNCH_SECONDS);
        setAutoLaunchPaused(false);
        if (simRef.current) {
          simRef.current.lifetimeKillsByKind = {
            ...(freshMeta.lifetimeKillsByKind || {}),
          };
          simRef.current.startRound(1, freshMeta, false);
        }
        syncHud();
      },

      toggleMute,

      buyUpgrade: (key) => {
        if (simRef.current.buyUpgrade(key)) syncHud();
      },

      buyWeaponUpgrade: (key) => {
        const currentMeta = metaRef.current;
        const levels = currentMeta.weaponLevels || {};
        const rank = levels[key] || 0;
        const tierCost = getWeaponUpgradeCost(key, rank);
        if (
          currentMeta.gems < tierCost.gems ||
          (currentMeta.quantumCores || 0) < tierCost.cores
        ) {
          return false;
        }
        const nextMeta = saveMeta({
          ...currentMeta,
          gems: currentMeta.gems - tierCost.gems,
          quantumCores: (currentMeta.quantumCores || 0) - tierCost.cores,
          weaponLevels: { ...levels, [key]: rank + 1 },
        });
        metaRef.current = nextMeta;
        setMeta(nextMeta);
        simRef.current.syncPermanentWeapons(nextMeta);
        audioRef.current?.playUpgrade();
        syncHud();
        return true;
      },

      upgradeShip: () => {
        const currentMeta = metaRef.current;
        const cost = getShipLevelUpCost(currentMeta.shipLevel);
        if (currentMeta.gems < cost) return false;
        const nextMeta = saveMeta({
          ...currentMeta,
          gems: currentMeta.gems - cost,
          shipLevel: currentMeta.shipLevel + 1,
        });
        metaRef.current = nextMeta;
        setMeta(nextMeta);
        simRef.current.meta = nextMeta;
        audioRef.current?.playUpgrade();
        syncHud();
        return true;
      },

      buyPermUpgrade: (key) => {
        const currentMeta = metaRef.current;
        const rank = currentMeta.permanentUpgrades?.[key] || 0;
        const cost = getPermUpgradeCost(key, rank);
        if (currentMeta.gems < cost) return false;
        const nextMeta = saveMeta({
          ...currentMeta,
          gems: currentMeta.gems - cost,
          permanentUpgrades: {
            ...(currentMeta.permanentUpgrades || {}),
            [key]: rank + 1,
          },
        });
        metaRef.current = nextMeta;
        setMeta(nextMeta);
        simRef.current.meta = nextMeta;
        audioRef.current?.playUpgrade();
        syncHud();
        return true;
      },

      buyQuantumTech: (key) => {
        const currentMeta = metaRef.current;
        const hullProfile =
          HULL_PROFILES[currentMeta?.selectedHull || "VANGUARD"];
        if (!isQuantumTechUnlocked(key, currentMeta, hullProfile)) return false;

        const tech = currentMeta.quantumTech || {};
        const rank = tech[key] || 0;
        const cost = getQuantumTechCost(key, rank);
        if ((currentMeta.quantumCores || 0) < cost) return false;

        const nextMeta = saveMeta({
          ...currentMeta,
          quantumCores: currentMeta.quantumCores - cost,
          quantumTech: { ...tech, [key]: rank + 1 },
        });
        metaRef.current = nextMeta;
        setMeta(nextMeta);
        if (simRef.current) simRef.current.meta = nextMeta;
        audioRef.current?.playUpgrade();
        syncHud();
        return true;
      },

      selectHull: (hullId) => {
        const nextMeta = saveMeta({ ...metaRef.current, selectedHull: hullId });
        metaRef.current = nextMeta;
        setMeta(nextMeta);
        simRef.current.syncPermanentWeapons(nextMeta);
        syncHud();
      },

      nextRound: () => {
        const nextRoundNum =
          (roundSummaryRef.current?.round || hudRef.current.round) + 1;
        const latestMeta = metaRef.current;
        setRoundSummary(null);
        setDrydockOpen(false);
        setAutoLaunchSec(AUTO_LAUNCH_SECONDS);
        setAutoLaunchPaused(false);
        simRef.current.startRound(nextRoundNum, latestMeta, true);
        syncHud();
      },

      retryRound: () => {
        const currentRound =
          postMortemRef.current?.round || hudRef.current.round;
        const latestMeta = metaRef.current;
        setPostMortem(null);
        setRoundSummary(null);
        setDrydockOpen(false);
        setAutoLaunchSec(AUTO_LAUNCH_SECONDS);
        setAutoLaunchPaused(false);
        simRef.current.startRound(currentRound, latestMeta, true);
        syncHud();
      },

      prestige: () => {
        const currentMeta = metaRef.current;
        const earnedCores = simRef.current.getPendingQuantumCores();
        if (earnedCores < 5) return false;

        const nextMeta = saveMeta({
          ...currentMeta,
          quantumCores: (currentMeta.quantumCores || 0) + earnedCores,
          prestigeCount: (currentMeta.prestigeCount || 0) + 1,
          lifetimeKillsByKind: simRef.current.getLifetimeKillsSnapshot(),
          marketplaceCounts: createEmptyMarketplaceCounts(),
        });
        metaRef.current = nextMeta;
        setMeta(nextMeta);
        setRoundSummary(null);
        setPostMortem(null);
        setDrydockOpen(false);
        setAutoLaunchSec(AUTO_LAUNCH_SECONDS);
        setAutoLaunchPaused(false);
        simRef.current.startRound(1, nextMeta, false);
        audioRef.current?.playLevelUp();
        syncHud();
        return true;
      },
    }),
    [syncHud, toggleMute]
  );

  const recommendedUpgrade = useMemo(
    () => getRecommendedDrydockUpgrade(meta),
    [meta]
  );

  const applyRecommendedUpgrade = useCallback(() => {
    const rec = getRecommendedDrydockUpgrade(metaRef.current);
    if (!rec) return false;
    if (rec.kind === "ship") {
      return actions.upgradeShip();
    }
    if (rec.kind === "perm") {
      return actions.buyPermUpgrade(rec.key);
    }
    return false;
  }, [actions]);

  useEffect(() => {
    if (
      !drydockOpen ||
      !roundSummary ||
      roundSummary.fromLoss ||
      autoLaunchPaused
    ) {
      return;
    }

    if (autoLaunchSec <= 0) {
      applyRecommendedUpgrade();
      actions.nextRound();
      return;
    }

    const id = setTimeout(() => {
      setAutoLaunchSec((s) => Math.max(0, s - 1));
    }, 1000);

    return () => clearTimeout(id);
  }, [
    drydockOpen,
    roundSummary,
    autoLaunchPaused,
    autoLaunchSec,
    applyRecommendedUpgrade,
    actions,
  ]);

  return {
    simRef,
    aiRef,
    meta,
    hud,
    muted,
    roundSummary,
    postMortem,
    drydockOpen,
    autoLaunchSec,
    autoLaunchPaused,
    setAutoLaunchPaused,
    recommendedUpgrade,
    applyRecommendedUpgrade,
    actions,
  };
}
