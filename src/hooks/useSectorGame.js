import { useCallback, useEffect, useRef, useState } from "react";
import { AudioSynth } from "../engine/AudioSynth";
import { SectorSimulation } from "../engine/SectorSimulation";
import { TacticalTriageAI } from "../engine/TacticalTriageAI";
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

  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState(() => simRef.current.getHudState());
  const [roundSummary, setRoundSummary] = useState(null);
  const [postMortem, setPostMortem] = useState(null);
  const [drydockOpen, setDrydockOpen] = useState(false);

  const syncHud = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    setHud(sim.getHudState());
    if (sim.meta && sim.meta.gems !== meta.gems) {
      const updated = saveMeta({ ...sim.meta });
      setMeta(updated);
    }
  }, [meta.gems]);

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
        return updated;
      });
      setRoundSummary(summary);
      setDrydockOpen(true);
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
        return updated;
      });
      setPostMortem(report);
      syncHud();
    };

    const hudInterval = setInterval(syncHud, 66);
    return () => clearInterval(hudInterval);
  }, [syncHud]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const sim = simRef.current;
      if (!sim || sim.paused || roundSummary || postMortem) return;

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
  }, [roundSummary, postMortem, syncHud]);

  const actions = {
    exchangeCurrency: (exchangeId) => {
      const offer = MARKETPLACE_EXCHANGES?.[exchangeId];
      const sim = simRef.current;
      if (!offer || !sim) return false;

      const currentCount = meta.marketplaceCounts?.[exchangeId] || 0;
      const cost = getMarketplaceExchangeCost(exchangeId, currentCount);

      const availableCr = sim.credits || 0;
      const availableGems = meta.gems || 0;
      if (availableCr < cost.credits || availableGems < cost.gems) {
        return false;
      }

      if (cost.credits > 0) {
        sim.credits = Math.max(0, availableCr - cost.credits);
      }

      const nextMeta = saveMeta({
        ...meta,
        gems: availableGems - cost.gems + (offer.receiveGems || 0),
        quantumCores: (meta.quantumCores || 0) + (offer.receiveCores || 0),
        marketplaceCounts: {
          ...createEmptyMarketplaceCounts(),
          ...(meta.marketplaceCounts || {}),
          [exchangeId]: currentCount + 1,
        },
      });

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
      const targetRound = round ?? postMortem?.round ?? hud.round;
      setRoundSummary(
        (prev) =>
          prev ?? {
            round: targetRound,
            kills: postMortem?.kills ?? 0,
            target: hud.roundKillTarget ?? 0,
            score: postMortem?.score ?? 0,
            gemsEarned: 0,
            fromLoss: Boolean(postMortem),
          }
      );
      setDrydockOpen(true);
    },

    closeDrydock: () => {
      setDrydockOpen(false);
    },

    newGame: () => {
      const freshMeta = resetMeta();
      setMeta(freshMeta);
      setRoundSummary(null);
      setPostMortem(null);
      setDrydockOpen(false);
      if (simRef.current) {
        simRef.current.lifetimeKillsByKind = {
          ...(freshMeta.lifetimeKillsByKind || {}),
        };
        simRef.current.startRound(1, freshMeta, false);
      }
      syncHud();
    },

    toggleMute: () => setMuted(audioRef.current.toggleMute()),

    buyUpgrade: (key) => {
      if (simRef.current.buyUpgrade(key)) syncHud();
    },

    buyWeaponUpgrade: (key) => {
      const levels = meta.weaponLevels || {};
      const rank = levels[key] || 0;
      const tierCost = getWeaponUpgradeCost(key, rank);
      if (
        meta.gems < tierCost.gems ||
        (meta.quantumCores || 0) < tierCost.cores
      ) {
        return;
      }
      const nextMeta = saveMeta({
        ...meta,
        gems: meta.gems - tierCost.gems,
        quantumCores: (meta.quantumCores || 0) - tierCost.cores,
        weaponLevels: { ...levels, [key]: rank + 1 },
      });
      setMeta(nextMeta);
      simRef.current.syncPermanentWeapons(nextMeta);
      audioRef.current?.playUpgrade();
      syncHud();
    },

    upgradeShip: () => {
      const cost = getShipLevelUpCost(meta.shipLevel);
      if (meta.gems < cost) return;
      const nextMeta = saveMeta({
        ...meta,
        gems: meta.gems - cost,
        shipLevel: meta.shipLevel + 1,
      });
      setMeta(nextMeta);
      simRef.current.meta = nextMeta;
      audioRef.current?.playUpgrade();
    },

    buyPermUpgrade: (key) => {
      const rank = meta.permanentUpgrades[key] || 0;
      const cost = getPermUpgradeCost(key, rank);
      if (meta.gems < cost) return;
      const nextMeta = saveMeta({
        ...meta,
        gems: meta.gems - cost,
        permanentUpgrades: { ...meta.permanentUpgrades, [key]: rank + 1 },
      });
      setMeta(nextMeta);
      simRef.current.meta = nextMeta;
      audioRef.current?.playUpgrade();
    },

    buyQuantumTech: (key) => {
      const hullProfile = HULL_PROFILES[meta?.selectedHull || "VANGUARD"];
      if (!isQuantumTechUnlocked(key, meta, hullProfile)) return;

      const tech = meta.quantumTech || {};
      const rank = tech[key] || 0;
      const cost = getQuantumTechCost(key, rank);
      if ((meta.quantumCores || 0) < cost) return;

      const nextMeta = saveMeta({
        ...meta,
        quantumCores: meta.quantumCores - cost,
        quantumTech: { ...tech, [key]: rank + 1 },
      });
      setMeta(nextMeta);
      if (simRef.current) simRef.current.meta = nextMeta;
      audioRef.current?.playUpgrade();
      syncHud();
    },

    selectHull: (hullId) => {
      const nextMeta = saveMeta({ ...meta, selectedHull: hullId });
      setMeta(nextMeta);
      simRef.current.syncPermanentWeapons(nextMeta);
      syncHud();
    },

    nextRound: () => {
      const nextRoundNum = (roundSummary?.round || hud.round) + 1;
      setRoundSummary(null);
      setDrydockOpen(false);
      simRef.current.startRound(nextRoundNum, meta, true);
      syncHud();
    },

    retryRound: () => {
      const currentRound = postMortem?.round || hud.round;
      setPostMortem(null);
      setRoundSummary(null);
      setDrydockOpen(false);
      simRef.current.startRound(currentRound, meta, true);
      syncHud();
    },

    prestige: () => {
      const earnedCores = simRef.current.getPendingQuantumCores();
      if (earnedCores < 5) return;

      const nextMeta = saveMeta({
        ...meta,
        quantumCores: (meta.quantumCores || 0) + earnedCores,
        prestigeCount: (meta.prestigeCount || 0) + 1,
        lifetimeKillsByKind: simRef.current.getLifetimeKillsSnapshot(),
        marketplaceCounts: createEmptyMarketplaceCounts(),
      });
      setMeta(nextMeta);
      setRoundSummary(null);
      setPostMortem(null);
      setDrydockOpen(false);
      simRef.current.startRound(1, nextMeta, false);
      audioRef.current?.playLevelUp();
      syncHud();
    },
  };

  return {
    simRef,
    aiRef,
    meta,
    hud,
    muted,
    roundSummary,
    postMortem,
    drydockOpen,
    actions,
  };
}
