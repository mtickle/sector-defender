import { ENTITY_TYPES, generateAsteroidShape } from "./EntityCatalog";

function getArenaScale(sim) {
  return Math.max(0.58, Math.min(1.0, Math.min(sim.width, sim.height) / 640));
}

function getSquarePerimeterPoint(cx, cy, angle, pad) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const maxAxis = Math.max(Math.abs(cos), Math.abs(sin)) || 1;
  const distToEdge = Math.min(cx, cy) / maxAxis + pad;
  return {
    x: cx + cos * distToEdge,
    y: cy + sin * distToEdge,
  };
}

function pickTemplateForRound(sim) {
  if (sim.isBonusMeteorRound) {
    return Math.random() < 0.45 ? ENTITY_TYPES.COMET : ENTITY_TYPES.ASTEROID;
  }

  const r = Math.random();
  const mut = sim.mutator?.id;

  if (sim.round >= 3 && r < 0.065) return ENTITY_TYPES.MIRV_CARRIER;

  if (mut === "SALVAGE_RUSH" && r < 0.26) return ENTITY_TYPES.SALVAGE;
  if (r < 0.12) return ENTITY_TYPES.SALVAGE;

  if (mut === "MINEFIELD" && r < 0.38) return ENTITY_TYPES.MINE;
  if (sim.round >= 2 && r < 0.25) return ENTITY_TYPES.MINE;

  if (mut === "PIRATE_SURGE" && r < 0.5) return ENTITY_TYPES.PIRATE;
  if (sim.round >= 2 && r < 0.4) return ENTITY_TYPES.PIRATE;

  if (mut === "METEOR_STORM" && r < 0.78) return ENTITY_TYPES.COMET;
  if (r < 0.64) return ENTITY_TYPES.COMET;

  return ENTITY_TYPES.ASTEROID;
}

export function spawnSupplyPod(sim) {
  const scale = getArenaScale(sim);
  const cx = sim.width / 2;
  const cy = sim.height / 2;
  const spawnAngle = Math.random() * Math.PI * 2;
  const radius = 15 * scale;
  const { x: sx, y: sy } = getSquarePerimeterPoint(
    cx,
    cy,
    spawnAngle,
    radius + 4
  );

  // Chord path across the arena so it never hits the center ship
  const chordOffset = (Math.random() < 0.5 ? 1 : -1) * (Math.PI * 0.26);
  const travelAngle = spawnAngle + Math.PI + chordOffset;
  const speed = (48 + Math.random() * 14) * (0.72 + 0.28 * scale);

  const isGems = Math.random() < 0.45;
  const diff = sim.getDifficulty();
  const amount = isGems
    ? Math.max(2, Math.round((2 + sim.round * 0.5) * diff.gemBonusMult))
    : Math.round((65 + sim.round * 32) * Math.pow(1.14, sim.round - 1));

  sim.entities.push({
    id: sim.nextId++,
    kind: "SUPPLY_POD",
    label: isGems ? "GEM CACHE" : "CREDIT CACHE",
    rewardType: isGems ? "GEMS" : "CREDITS",
    rewardAmount: amount,
    points: 0,
    credits: 0,
    hp: 999999,
    maxHp: 999999,
    radius,
    damage: 0,
    color: isGems ? "#e879f9" : "#34d399",
    x: sx,
    y: sy,
    vx: Math.cos(travelAngle) * speed,
    vy: Math.sin(travelAngle) * speed,
    maxSpeed: speed,
    rot: 0,
    rotSpeed: 1.6,
    strafeDir: 1,
    fireTimer: 999,
    age: 0,
    flash: 0,
    splitTier: 0,
    isFragment: false,
    spawnGrace: 0,
    armored: false,
    elite: false,
    dead: false,
  });
}

export function spawnEntity(sim, spawnAngle) {
  const diff = sim.getDifficulty();
  const scale = getArenaScale(sim);
  const cx = sim.width / 2;
  const cy = sim.height / 2;

  const template = pickTemplateForRound(sim);
  const mutSpeedMult =
    sim.isBonusMeteorRound || sim.mutator?.id === "METEOR_STORM" ? 1.12 : 1.0;

  // Gentler +2.5% per-round speed ramp so Round 8 stays readable
  const speedCap = diff.level > 12 ? 2.15 : 1.65;
  const speedScale =
    Math.min(
      speedCap,
      (1 + (sim.round - 1) * 0.025) * mutSpeedMult * diff.speedMult
    ) *
    (0.68 + 0.32 * scale);

  // Arms-race exponential HP curve (~1.22^(round - 1))
  const armsRaceCurve =
    Math.pow(1.22, sim.round - 1) * (1 + (sim.round - 1) * 0.12);
  const hpScale =
    (sim.isBonusMeteorRound ? armsRaceCurve * 0.65 : armsRaceCurve) *
    diff.hpMult;

  const isArmored =
    !sim.isBonusMeteorRound &&
    sim.round >= 4 &&
    template.kind !== "SALVAGE" &&
    Math.random() < Math.min(0.45, 0.12 + (sim.round - 4) * 0.05);
  const isElite =
    !sim.isBonusMeteorRound &&
    sim.round >= 7 &&
    template.kind !== "SALVAGE" &&
    Math.random() < Math.min(0.3, 0.08 + (sim.round - 7) * 0.04);

  let splitTier = 0;
  let radius = template.radius * scale;
  let hpMult = (isArmored ? 1.35 : 1.0) * (isElite ? 1.85 : 1.0);
  let speedTierMult = 1.0;
  let rewardMult =
    (sim.isBonusMeteorRound ? 0.62 : 1.0) *
    (isArmored ? 1.25 : 1.0) *
    (isElite ? 1.65 : 1.0);

  if (template.kind === "ASTEROID") {
    const roll = Math.random();
    if (roll < 0.34) {
      splitTier = 2;
      radius = (24 + Math.random() * 5) * scale;
      hpMult *= 2.1;
      speedTierMult = 0.78;
      rewardMult *= 1.55;
    } else if (roll < 0.72) {
      splitTier = 1;
      radius = (16 + Math.random() * 3.5) * scale;
      hpMult *= 1.25;
      speedTierMult = 0.98;
      rewardMult *= 1.15;
    } else {
      splitTier = 0;
      radius = (9.5 + Math.random() * 3) * scale;
      hpMult *= 0.75;
      speedTierMult = 1.22;
      rewardMult *= 0.85;
    }
  }

  const { x: sx, y: sy } = getSquarePerimeterPoint(
    cx,
    cy,
    spawnAngle,
    radius + 6
  );

  const maxSpeed = template.speed * speedScale * speedTierMult;

  let vx;
  let vy;
  if (template.kind === "SALVAGE") {
    const chordOffset = (Math.random() < 0.5 ? 1 : -1) * (Math.PI * 0.24);
    const travelAngle = spawnAngle + Math.PI + chordOffset;
    vx = Math.cos(travelAngle) * maxSpeed;
    vy = Math.sin(travelAngle) * maxSpeed;
  } else {
    const jitter =
      (Math.random() - 0.5) * (sim.isBonusMeteorRound ? 0.36 : 0.14);
    const aimCenter = Math.atan2(cy - sy, cx - sx) + jitter;
    vx = Math.cos(aimCenter) * maxSpeed;
    vy = Math.sin(aimCenter) * maxSpeed;
  }

  const scaledHp = Math.max(8, Math.round(template.baseHp * hpScale * hpMult));

  sim.entities.push({
    id: sim.nextId++,
    kind: template.kind,
    label: isElite ? `ELITE ${template.label}` : template.label,
    points: Math.round(template.points * rewardMult),
    credits: Math.round(template.credits * rewardMult),
    hp: scaledHp,
    maxHp: scaledHp,
    radius,
    damage: sim.isBonusMeteorRound
      ? 0
      : template.kind === "ASTEROID"
      ? Math.round(template.damage * (0.75 + splitTier * 0.3))
      : template.damage,
    color: isElite ? "#f43f5e" : template.color,
    x: sx,
    y: sy,
    vx,
    vy,
    maxSpeed,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 2.4,
    strafeDir: Math.random() < 0.5 ? 1 : -1,
    fireTimer: (1.5 + Math.random() * 1.4) * diff.enemyFireCooldownMult,
    age: 0,
    flash: 0,
    splitTier,
    isFragment: false,
    spawnGrace: 0,
    armored: isArmored,
    elite: isElite,
    shapeOffsets:
      template.kind === "ASTEROID" ? generateAsteroidShape(8) : null,
    dead: false,
  });
}

export function spawnBossDreadnought(sim) {
  sim.bossSpawned = true;
  const diff = sim.getDifficulty();
  const scale = getArenaScale(sim);
  const cx = sim.width / 2;
  const cy = sim.height / 2;
  const spawnAngle = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
  const radius = ENTITY_TYPES.DREADNOUGHT.radius * scale;
  const { x: sx, y: sy } = getSquarePerimeterPoint(
    cx,
    cy,
    spawnAngle,
    radius + 6
  );

  const bossTier = Math.max(1, Math.floor(sim.round / 5));
  const maxHp = Math.round(
    ENTITY_TYPES.DREADNOUGHT.baseHp *
      Math.pow(1.22, sim.round - 1) *
      (1 + (bossTier - 1) * 0.5) *
      diff.hpMult
  );
  const speed =
    (ENTITY_TYPES.DREADNOUGHT.speed + bossTier * 5) *
    diff.speedMult *
    (0.68 + 0.32 * scale);
  const aimCenter = Math.atan2(cy - sy, cx - sx);

  sim.screenShake = 12;
  sim._spawnFloatingText(
    cx,
    cy - 48 * scale,
    "WARNING: DREADNOUGHT",
    "#fb923c"
  );

  sim.entities.push({
    id: sim.nextId++,
    kind: "DREADNOUGHT",
    label: "DREADNOUGHT",
    points: ENTITY_TYPES.DREADNOUGHT.points * bossTier,
    credits: ENTITY_TYPES.DREADNOUGHT.credits * bossTier,
    hp: maxHp,
    maxHp,
    radius,
    damage: ENTITY_TYPES.DREADNOUGHT.damage,
    color: ENTITY_TYPES.DREADNOUGHT.color,
    x: sx,
    y: sy,
    vx: Math.cos(aimCenter) * speed,
    vy: Math.sin(aimCenter) * speed,
    maxSpeed: speed,
    rot: aimCenter,
    rotSpeed: 0,
    strafeDir: Math.random() < 0.5 ? 1 : -1,
    jankTimer: 0.9,
    fireTimer: 1.2,
    age: 0,
    flash: 0,
    splitTier: 0,
    isFragment: false,
    spawnGrace: 0,
    armored: true,
    elite: true,
    dead: false,
  });
}

export function updateWaveSpawning(sim, dt) {
  const diff = sim.getDifficulty();

  // Rare Tappable Supply Pods (max 2 per wave, not during Red Alert bonus)
  if (!sim.isBonusMeteorRound && sim.supplyPodsSpawned < 2) {
    sim.supplyPodTimer -= dt;
    if (sim.supplyPodTimer <= 0) {
      sim.supplyPodsSpawned += 1;
      sim.supplyPodTimer = 9 + Math.random() * 11;
      spawnSupplyPod(sim);
    }
  }

  // Red Alert Bonus Meteor Shower (every 5th round, 10 seconds, non-lethal)
  if (sim.isBonusMeteorRound) {
    if ((sim.bonusBannerTimer || 0) > 0) {
      return;
    }

    sim.bonusTimer = Math.max(0, sim.bonusTimer - dt);
    if (sim.bonusTimer <= 0) {
      sim.spawningHalted = true;
      return;
    }

    sim.spawnTimer -= dt;
    if (sim.spawnTimer <= 0) {
      const burst = 2 + Math.floor(Math.random() * 2);
      const baseAngle = Math.random() * Math.PI * 2;
      for (let i = 0; i < burst; i++) {
        spawnEntity(sim, baseAngle + (i - (burst - 1) / 2) * 0.34);
      }
      sim.spawnTimer = 0.32;
    }
    return;
  }

  if (
    sim.isBossRound &&
    !sim.bossSpawned &&
    sim.roundKills >= sim.roundKillTarget - 1
  ) {
    spawnBossDreadnought(sim);
  }

  const interceptorsActive = (sim.upgrades?.patriot || 0) > 0;

  const remainingQuota = Math.max(0, sim.roundKillTarget - sim.roundKills);
  if (remainingQuota <= 0 && (!sim.isBossRound || sim.bossDefeated)) {
    sim.spawningHalted = true;
  }

  if (sim.spawningHalted) return;

  sim.spawnTimer -= dt;
  if (sim.spawnTimer <= 0) {
    const progressRatio = sim.roundKills / Math.max(1, sim.roundKillTarget);
    const isTapering = progressRatio >= 0.75 || sim.bossSpawned;

    const baseCluster = isTapering
      ? 1
      : sim.round >= 3 && Math.random() < 0.38
      ? 3
      : sim.round >= 2
      ? 2
      : 1;

    const maxNeeded = Math.max(1, Math.ceil(remainingQuota));
    const clusterSize = Math.min(
      maxNeeded,
      Math.max(1, baseCluster + (isTapering ? 0 : diff.clusterBonus))
    );

    const baseAngle = Math.random() * Math.PI * 2;
    for (let i = 0; i < clusterSize; i++) {
      spawnEntity(sim, baseAngle + (i - (clusterSize - 1) / 2) * 0.28);
    }

    const baseInterval = Math.max(0.45, 1.42 - sim.round * 0.085);
    const taperMult = isTapering ? 1.65 : 1.0;
    sim.spawnTimer =
      (sim.bossSpawned ? baseInterval * 1.9 : baseInterval) *
      diff.spawnIntervalMult *
      taperMult;
  }
}

export function updateEntitiesAndBolts(sim, dt) {
  const interceptorsActive = (sim.upgrades?.patriot || 0) > 0;
  const scale = getArenaScale(sim);
  const cx = sim.width / 2;
  const cy = sim.height / 2;
  const diff = sim.getDifficulty();

  // Move enemy plasma bolts
  for (const eb of sim.enemyBolts) {
    if (eb.dead) continue;
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    if (Math.hypot(eb.x - cx, eb.y - cy) < 16 * scale) {
      eb.dead = true;
      if (!sim.isBonusMeteorRound) {
        sim._damageShip(eb.damage, Math.atan2(eb.y - cy, eb.x - cx));
      }
    } else if (
      eb.x < -50 ||
      eb.x > sim.width + 50 ||
      eb.y < -50 ||
      eb.y > sim.height + 50
    ) {
      eb.dead = true;
    }
  }

  // Move entities & run threat AI
  for (const ent of sim.entities) {
    if (ent.dead) continue;
    if (ent.spawnGrace > 0) {
      ent.spawnGrace = Math.max(0, ent.spawnGrace - dt);
    }
    ent.rot += ent.rotSpeed * dt;

    if (ent.kind === "DART") {
      if (ent.age > 0.22) {
        const toCenter = Math.atan2(cy - ent.y, cx - ent.x);
        ent.vx +=
          (Math.cos(toCenter) * ent.maxSpeed - ent.vx) * Math.min(1, dt * 6.5);
        ent.vy +=
          (Math.sin(toCenter) * ent.maxSpeed - ent.vy) * Math.min(1, dt * 6.5);
      }
      ent.rot = Math.atan2(ent.vy, ent.vx);
    } else if (ent.kind === "DREADNOUGHT") {
      const dx = cx - ent.x;
      const dy = cy - ent.y;
      const dist = Math.hypot(dx, dy) || 1;
      const desiredOrbit = Math.min(sim.width, sim.height) * 0.35;
      const radialPull = dist > desiredOrbit ? 0.65 : -0.25;
      const tangentX = -dy / dist;
      const tangentY = dx / dist;

      ent.jankTimer = (ent.jankTimer || 0.8) - dt;
      if (ent.jankTimer <= 0) {
        ent.jankTimer =
          (0.75 + Math.random() * 0.85) * diff.enemyFireCooldownMult;
        ent.strafeDir = Math.random() < 0.5 ? -1 : 1;
        ent.x += tangentX * ent.strafeDir * 14 * scale;
        ent.y += tangentY * ent.strafeDir * 14 * scale;
        sim._spawnParticles(ent.x, ent.y, "#fb923c", 6);
      }

      const wiggle = Math.sin(ent.age * 13) * 85 * scale;
      const targetVx =
        ((dx / dist) * radialPull + tangentX * ent.strafeDir * 1.15) *
          ent.maxSpeed +
        tangentX * wiggle;
      const targetVy =
        ((dy / dist) * radialPull + tangentY * ent.strafeDir * 1.15) *
          ent.maxSpeed +
        tangentY * wiggle;

      ent.vx += (targetVx - ent.vx) * Math.min(1, dt * 5.5);
      ent.vy += (targetVy - ent.vy) * Math.min(1, dt * 5.5);
      ent.rot = Math.atan2(dy, dx);

      ent.fireTimer -= dt;
      if (interceptorsActive && ent.fireTimer <= 0) {
        ent.fireTimer =
          Math.max(0.75, 1.5 - sim.round * 0.04) * diff.enemyFireCooldownMult;
        const aim = Math.atan2(dy, dx);
        const spreads = diff.level >= 14 ? [-0.2, 0, 0.2] : [-0.14, 0.14];
        for (const spread of spreads) {
          const boltSpeed =
            (205 + sim.round * 4) * diff.boltSpeedMult * (0.68 + 0.32 * scale);
          sim.enemyBolts.push({
            id: sim.nextId++,
            x: ent.x + Math.cos(aim + spread) * 20 * scale,
            y: ent.y + Math.sin(aim + spread) * 20 * scale,
            vx: Math.cos(aim + spread) * boltSpeed,
            vy: Math.sin(aim + spread) * boltSpeed,
            damage: Math.round((16 + sim.round * 1.4) * diff.damageTakenMult),
            dead: false,
          });
        }
      }
    } else if (ent.kind === "PIRATE") {
      const dx = cx - ent.x;
      const dy = cy - ent.y;
      const dist = Math.hypot(dx, dy) || 1;
      const desiredOrbit = Math.min(sim.width, sim.height) * 0.34;
      const radialPull = dist > desiredOrbit ? 0.55 : -0.15;
      const tangentX = -dy / dist;
      const tangentY = dx / dist;
      const targetVx =
        ((dx / dist) * radialPull + tangentX * ent.strafeDir * 0.85) *
        ent.maxSpeed;
      const targetVy =
        ((dy / dist) * radialPull + tangentY * ent.strafeDir * 0.85) *
        ent.maxSpeed;
      ent.vx += (targetVx - ent.vx) * Math.min(1, dt * 2.5);
      ent.vy += (targetVy - ent.vy) * Math.min(1, dt * 2.5);

      const maxEngageRange =
        Math.min(sim.width, sim.height) * (diff.level >= 14 ? 0.48 : 0.4);
      ent.fireTimer -= dt;
      if (interceptorsActive && ent.fireTimer <= 0 && dist < maxEngageRange) {
        ent.fireTimer =
          Math.max(1.1, 2.7 - sim.round * 0.1) * diff.enemyFireCooldownMult;
        const boltSpeed =
          (165 + sim.round * 4) * diff.boltSpeedMult * (0.68 + 0.32 * scale);
        sim.enemyBolts.push({
          id: sim.nextId++,
          x: ent.x,
          y: ent.y,
          vx: (dx / dist) * boltSpeed,
          vy: (dy / dist) * boltSpeed,
          damage: Math.round((12 + sim.round * 1.5) * diff.damageTakenMult),
          dead: false,
        });
      }
    }

    ent.x += ent.vx * dt;
    ent.y += ent.vy * dt;

    if (sim.spawningHalted) {
      const offScreen =
        ent.x < -12 ||
        ent.x > sim.width + 12 ||
        ent.y < -12 ||
        ent.y > sim.height + 12;
      if (offScreen && ent.age > 0.8) {
        ent.dead = true;
        continue;
      }
    } else if (ent.kind === "SALVAGE" || ent.kind === "SUPPLY_POD") {
      const margin = 70;
      if (
        ent.age > 2.5 &&
        (ent.x < -margin ||
          ent.x > sim.width + margin ||
          ent.y < -margin ||
          ent.y > sim.height + margin)
      ) {
        ent.dead = true;
        continue;
      }
    }

    ent.age += dt;

    const distToCenter = Math.hypot(ent.x - cx, ent.y - cy);
    if (distToCenter < ent.radius + 15 * scale) {
      ent.dead = true;
      if (
        ent.kind !== "SALVAGE" &&
        ent.kind !== "SUPPLY_POD" &&
        !sim.isBonusMeteorRound
      ) {
        const roundDmgScale =
          (1 + (sim.round - 1) * 0.1) * diff.damageTakenMult;
        sim._damageShip(
          Math.round(ent.damage * roundDmgScale),
          Math.atan2(ent.y - cy, ent.x - cx)
        );
        sim._spawnParticles(ent.x, ent.y, ent.color, 14);
      } else if (sim.isBonusMeteorRound) {
        sim._spawnParticles(ent.x, ent.y, "#fca5a5", 8);
      }
    }
  }
}
