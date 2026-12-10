export const ENTITY_TYPES = {
  ASTEROID: {
    kind: "ASTEROID",
    label: "Scrap",
    points: 10,
    credits: 8,
    baseHp: 30,
    radius: 18,
    speed: 48,
    damage: 12,
    color: "#94a3b8",
  },
  COMET: {
    kind: "COMET",
    label: "Comet",
    points: 50,
    credits: 22,
    baseHp: 45,
    radius: 14,
    speed: 118,
    damage: 26,
    color: "#38bdf8",
  },
  MINE: {
    kind: "MINE",
    label: "EMP Mine",
    points: 75,
    credits: 30,
    baseHp: 35,
    radius: 15,
    speed: 62,
    damage: 32,
    color: "#c084fc",
  },
  PIRATE: {
    kind: "PIRATE",
    label: "Pirate",
    points: 150,
    credits: 55,
    baseHp: 100,
    radius: 17,
    speed: 74,
    damage: 22,
    color: "#f43f5e",
  },
  SALVAGE: {
    kind: "SALVAGE",
    label: "Salvage",
    points: 250,
    credits: 95,
    baseHp: 40,
    radius: 15,
    speed: 96,
    damage: 0,
    color: "#fbbf24",
  },
  MIRV_CARRIER: {
    kind: "MIRV_CARRIER",
    label: "MIRV Pod",
    points: 180,
    credits: 65,
    baseHp: 95,
    radius: 19,
    speed: 58,
    damage: 28,
    color: "#10b981",
  },
  DART: {
    kind: "DART",
    label: "Micro-Dart",
    points: 65,
    credits: 20,
    baseHp: 18,
    radius: 7,
    speed: 255,
    damage: 14,
    color: "#fde047",
  },
  DREADNOUGHT: {
    kind: "DREADNOUGHT",
    label: "DREADNOUGHT",
    points: 1200,
    credits: 320,
    baseHp: 850,
    radius: 36,
    speed: 85,
    damage: 45,
    color: "#fb923c",
  },
};

export const BASE_MAX_LEVELS = {
  fireRate: 12,
  damage: 15,
  turnSpeed: 10,
  shield: 12,
  multiGun: 3,
  missiles: 5,
  tesla: 4,
  patriot: 5,
};

export function rollRoundMutator(round) {
  if (round % 5 === 0) {
    return {
      id: "BOSS_ENCOUNTER",
      name: "DREADNOUGHT ALERT",
      desc: "Clear escort to engage Sector Boss (2x Gems)",
    };
  }
  if (round === 1) {
    return {
      id: "STANDARD",
      name: "STANDARD PATROL",
      desc: "Baseline sector defense",
    };
  }
  const pool = [
    {
      id: "PIRATE_SURGE",
      name: "PIRATE BLOCKADE",
      desc: "Heavy Raider presence (+25% Gems)",
    },
    {
      id: "METEOR_STORM",
      name: "METEOR SHOWER",
      desc: "High-velocity Comet swarm",
    },
    {
      id: "SALVAGE_RUSH",
      name: "SALVAGE CONVOY",
      desc: "3x Golden Salvage Pods",
    },
    {
      id: "MINEFIELD",
      name: "DRIFTING MINEFIELD",
      desc: "Dense EMP Mine clusters",
    },
  ];
  return pool[(round - 2) % pool.length];
}

export function generateAsteroidShape(vertexCount = 8) {
  const offsets = [];
  for (let i = 0; i < vertexCount; i++) {
    offsets.push(0.72 + Math.random() * 0.42);
  }
  return offsets;
}
