import { getPrestigeMultipliers } from "./MetaProgression";

function spawnSingleProjectile(
  sim,
  forwardDist,
  lateralOffset,
  angleOffset = 0,
  dmgScale = 1
) {
  const cx = sim.width / 2;
  const cy = sim.height / 2;
  const speed = sim.getBulletSpeed();
  const angle = sim.turretAngle + angleOffset;

  const perpX = -Math.sin(sim.turretAngle) * lateralOffset;
  const perpY = Math.cos(sim.turretAngle) * lateralOffset;

  sim.projectiles.push({
    id: sim.nextId++,
    x: cx + Math.cos(sim.turretAngle) * forwardDist + perpX,
    y: cy + Math.sin(sim.turretAngle) * forwardDist + perpY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    damage: Math.round(sim.getDamage() * dmgScale),
    life: 1.5,
    dead: false,
  });
  sim.stats.shotsFired += 1;
}

export function fireMainRailgun(sim) {
  const gunTier = sim.upgrades.multiGun;

  if (gunTier === 0) {
    spawnSingleProjectile(sim, 26, 7 * sim.barrelToggle, 0, 1.0);
    sim.barrelToggle *= -1;
  } else if (gunTier === 1) {
    spawnSingleProjectile(sim, 26, -7, 0, 0.85);
    spawnSingleProjectile(sim, 26, 7, 0, 0.85);
  } else if (gunTier === 2) {
    spawnSingleProjectile(sim, 26, -7, 0, 0.8);
    spawnSingleProjectile(sim, 26, 7, 0, 0.8);
    spawnSingleProjectile(sim, 16, -15, -0.045, 0.65);
    spawnSingleProjectile(sim, 16, 15, 0.045, 0.65);
  } else {
    spawnSingleProjectile(sim, 29, 0, 0, 1.0);
    spawnSingleProjectile(sim, 26, -7, -0.02, 0.75);
    spawnSingleProjectile(sim, 26, 7, 0.02, 0.75);
    spawnSingleProjectile(sim, 16, -15, -0.065, 0.6);
    spawnSingleProjectile(sim, 16, 15, 0.065, 0.6);
  }

  sim.audio?.playFire();
}

export function launchSeekerSalvo(sim) {
  const lvl = sim.upgrades.missiles;
  if (lvl <= 0) return;

  const inset = 16;
  const visibleTargets = sim.entities.filter(
    (e) =>
      !e.dead &&
      e.kind !== "SUPPLY_POD" &&
      e.kind !== "SALVAGE" &&
      e.x >= inset &&
      e.x <= sim.width - inset &&
      e.y >= inset &&
      e.y <= sim.height - inset
  );
  if (!visibleTargets.length) return;

  const cx = sim.width / 2;
  const cy = sim.height / 2;
  const extraPods = sim.meta?.quantumTech?.auxMissiles || 0;
  const salvoCount = Math.min(lvl, 4) + extraPods;

  const inboundDmgByTarget = new Map();
  for (const m of sim.missiles) {
    if (!m.dead && m.targetId) {
      inboundDmgByTarget.set(
        m.targetId,
        (inboundDmgByTarget.get(m.targetId) || 0) + m.damage
      );
    }
  }

  const ranked = [...visibleTargets].sort((a, b) => {
    const aCovered = (inboundDmgByTarget.get(a.id) || 0) >= a.hp ? -10000 : 0;
    const bCovered = (inboundDmgByTarget.get(b.id) || 0) >= b.hp ? -10000 : 0;
    const scoreA =
      aCovered + a.points * 3 - Math.hypot(a.x - cx, a.y - cy) * 0.35;
    const scoreB =
      bCovered + b.points * 3 - Math.hypot(b.x - cx, b.y - cy) * 0.35;
    return scoreB - scoreA;
  });

  const { damageMult } = getPrestigeMultipliers(sim.meta?.quantumCores || 0);

  for (let i = 0; i < salvoCount; i++) {
    const target = ranked[i % ranked.length];
    const side = i % 2 === 0 ? -1 : 1;
    const launchAngle = sim.turretAngle + side * (0.85 + i * 0.22);
    const cruiseSpeed = 128 + lvl * 8;
    const missileDamage = Math.round(
      (65 + lvl * 30 + sim.upgrades.damage * 8) * damageMult
    );

    sim.missiles.push({
      id: sim.nextId++,
      x: cx + Math.cos(launchAngle) * 18,
      y: cy + Math.sin(launchAngle) * 18,
      vx: Math.cos(launchAngle) * cruiseSpeed,
      vy: Math.sin(launchAngle) * cruiseSpeed,
      cruiseSpeed,
      boostSpeed: 375 + lvl * 24,
      turnRate: 4.4 + lvl * 0.55,
      boosting: false,
      age: 0,
      damage: missileDamage,
      splashRadius: 62 + lvl * 8,
      targetId: target.id,
      life: 4.6,
      trailTimer: 0,
      dead: false,
    });
  }
}

export function launchPatriotInterceptors(sim) {
  const salvoSize = sim.getPatriotSalvoSize();
  if (salvoSize <= 0 || !sim.enemyBolts.length) return;

  const cx = sim.width / 2;
  const cy = sim.height / 2;

  const assignedBoltIds = new Set();
  for (const pm of sim.patriotMissiles) {
    if (!pm.dead && pm.targetBoltId) {
      assignedBoltIds.add(pm.targetBoltId);
    }
  }

  const candidates = sim.enemyBolts
    .filter((eb) => !eb.dead && !assignedBoltIds.has(eb.id))
    .map((eb) => ({ bolt: eb, dist: Math.hypot(eb.x - cx, eb.y - cy) }))
    .filter((item) => item.dist > 34)
    .sort((a, b) => a.dist - b.dist);

  if (!candidates.length) return;

  const lvl = sim.upgrades.patriot || 1;
  const count = Math.min(salvoSize, candidates.length);

  for (let i = 0; i < count; i++) {
    const targetBolt = candidates[i].bolt;
    const angleToBolt = Math.atan2(targetBolt.y - cy, targetBolt.x - cx);
    const spread = (i - (count - 1) / 2) * 0.25;
    const launchAngle = angleToBolt + spread;
    const speed = 340;

    sim.patriotMissiles.push({
      id: sim.nextId++,
      x: cx + Math.cos(launchAngle) * 16,
      y: cy + Math.sin(launchAngle) * 16,
      vx: Math.cos(launchAngle) * speed,
      vy: Math.sin(launchAngle) * speed,
      maxSpeed: 640 + lvl * 35,
      turnRate: 14.5 + lvl * 1.4,
      targetBoltId: targetBolt.id,
      life: 2.2,
      trailTimer: 0,
      dead: false,
    });
  }
}

export function triggerTeslaArc(sim, onKillEntity) {
  const lvl = sim.upgrades.tesla;
  if (lvl <= 0) return;

  const cx = sim.width / 2;
  const cy = sim.height / 2;
  const techRank = sim.meta?.quantumTech?.teslaChain || 0;
  const inset = 16;
  const maxArenaRange = Math.min(sim.width, sim.height) * 0.36;
  const range = Math.min(maxArenaRange, 95 + lvl * 16 + techRank * 18);

  const candidates = sim.entities
    .filter(
      (e) =>
        !e.dead &&
        e.kind !== "SALVAGE" &&
        e.kind !== "SUPPLY_POD" &&
        e.x >= inset &&
        e.x <= sim.width - inset &&
        e.y >= inset &&
        e.y <= sim.height - inset
    )
    .map((e) => ({ ent: e, dist: Math.hypot(e.x - cx, e.y - cy) }))
    .filter((item) => item.dist <= range)
    .sort((a, b) => a.dist - b.dist);

  if (!candidates.length) return;

  const maxTargets = Math.min(lvl + techRank * 2, candidates.length);
  const { damageMult } = getPrestigeMultipliers(sim.meta?.quantumCores || 0);
  let prevX = cx;
  let prevY = cy;

  for (let i = 0; i < maxTargets; i++) {
    const target = candidates[i].ent;
    if (target.dead) continue;

    const arcDmg = Math.round((32 + lvl * 20) * damageMult);
    target.hp -= arcDmg;
    target.flash = 1;
    target.vx *= 0.82;
    target.vy *= 0.82;

    sim.teslaArcs.push({
      x1: prevX,
      y1: prevY,
      x2: target.x,
      y2: target.y,
      life: 0.16,
    });

    prevX = target.x;
    prevY = target.y;

    if (target.hp <= 0) {
      onKillEntity(target, true);
    }
  }
}

export function detonateEmpPulse(sim, onKillEntity) {
  const cx = sim.width / 2;
  const cy = sim.height / 2;
  const blastRadius = Math.min(sim.width, sim.height) * 0.36;

  sim.empCooldown = sim.empMaxCooldown;
  sim.screenShake = 10;
  sim.shockwaves.push({
    x: cx,
    y: cy,
    radius: 16,
    maxRadius: blastRadius,
    alpha: 1,
    color: "#22d3ee",
  });
  sim.audio?.playEmp();

  for (const eb of sim.enemyBolts) {
    if (!eb.dead && Math.hypot(eb.x - cx, eb.y - cy) <= blastRadius) {
      eb.dead = true;
    }
  }

  for (const ent of sim.entities) {
    if (ent.dead || ent.kind === "SUPPLY_POD" || ent.kind === "SALVAGE")
      continue;
    const dx = ent.x - cx;
    const dy = ent.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist <= blastRadius) {
      if (ent.kind === "ASTEROID" || ent.kind === "DART") {
        onKillEntity(ent, false);
      } else {
        const push = (1 - dist / blastRadius) * 190 + 60;
        const ang = Math.atan2(dy, dx);
        ent.vx += Math.cos(ang) * push;
        ent.vy += Math.sin(ang) * push;
        ent.hp -= 35;
        if (ent.hp <= 0) onKillEntity(ent, true);
      }
    }
  }
}

export function updateOrdnanceGuidance(sim, dt) {
  // Move player railgun bolts (terminate cleanly at the visible frame edge)
  for (const b of sim.projectiles) {
    if (b.dead) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (
      b.life <= 0 ||
      b.x < 0 ||
      b.x > sim.width ||
      b.y < 0 ||
      b.y > sim.height
    ) {
      b.dead = true;
    }
  }

  // Two-Stage Cruise -> Terminal Booster Heat-Seeking Missiles
  const terminalRange = Math.min(sim.width, sim.height) * 0.24;

  for (const m of sim.missiles) {
    if (m.dead) continue;
    m.life -= dt;
    m.age = (m.age || 0) + dt;
    if (m.life <= 0) {
      m.dead = true;
      continue;
    }

    let target = sim.entities.find(
      (e) =>
        !e.dead &&
        e.kind !== "SUPPLY_POD" &&
        e.kind !== "SALVAGE" &&
        e.id === m.targetId
    );
    if (!target) {
      let bestDist = Infinity;
      for (const e of sim.entities) {
        if (e.dead || e.kind === "SUPPLY_POD" || e.kind === "SALVAGE") continue;
        const d = Math.hypot(e.x - m.x, e.y - m.y);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
      if (target) m.targetId = target.id;
    }

    let currentAngle = Math.atan2(m.vy, m.vx);
    let distToTarget = Infinity;

    if (target) {
      distToTarget = Math.hypot(target.x - m.x, target.y - m.y);
      const effectiveSpeed = m.boosting ? m.boostSpeed : m.cruiseSpeed;
      const leadTime = Math.min(0.65, distToTarget / effectiveSpeed);
      const aimX = target.x + target.vx * leadTime;
      const aimY = target.y + target.vy * leadTime;
      const desiredAngle = Math.atan2(aimY - m.y, aimX - m.x);

      let angleDiff = desiredAngle - currentAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      const activeTurnRate = m.boosting ? m.turnRate * 2.15 : m.turnRate;
      const maxTurn = activeTurnRate * dt;
      currentAngle +=
        Math.abs(angleDiff) <= maxTurn
          ? angleDiff
          : Math.sign(angleDiff) * maxTurn;

      // Ignite solid-rocket terminal booster once lined up or inside terminal range
      if (
        !m.boosting &&
        m.age >= 0.45 &&
        (distToTarget <= terminalRange || Math.abs(angleDiff) < 0.28)
      ) {
        m.boosting = true;
        sim._spawnParticles(m.x, m.y, "#fde047", 5);
      }
    }

    const prevSpeed = Math.hypot(m.vx, m.vy);
    const desiredSpeed = m.boosting ? m.boostSpeed : m.cruiseSpeed;
    const accel = m.boosting ? 780 : 180;
    const nextSpeed =
      prevSpeed < desiredSpeed
        ? Math.min(desiredSpeed, prevSpeed + accel * dt)
        : Math.max(desiredSpeed, prevSpeed - accel * dt);

    m.vx = Math.cos(currentAngle) * nextSpeed;
    m.vy = Math.sin(currentAngle) * nextSpeed;
    m.x += m.vx * dt;
    m.y += m.vy * dt;

    m.trailTimer -= dt;
    if (m.trailTimer <= 0) {
      m.trailTimer = m.boosting ? 0.018 : 0.045;
      sim._spawnParticles(m.x, m.y, m.boosting ? "#fb923c" : "#fcd34d", 1);
    }
  }

  // Move & guide Patriot Anti-Ballistic Interceptors
  for (const pm of sim.patriotMissiles) {
    if (pm.dead) continue;
    pm.life -= dt;
    if (pm.life <= 0) {
      pm.dead = true;
      continue;
    }

    let targetBolt = sim.enemyBolts.find(
      (eb) => !eb.dead && eb.id === pm.targetBoltId
    );
    if (!targetBolt) {
      let bestDist = Infinity;
      for (const eb of sim.enemyBolts) {
        if (eb.dead) continue;
        const d = Math.hypot(eb.x - pm.x, eb.y - pm.y);
        if (d < bestDist) {
          bestDist = d;
          targetBolt = eb;
        }
      }
      if (targetBolt) pm.targetBoltId = targetBolt.id;
    }

    if (!targetBolt) {
      pm.dead = true;
      continue;
    }

    let currentAngle = Math.atan2(pm.vy, pm.vx);
    const dist = Math.hypot(targetBolt.x - pm.x, targetBolt.y - pm.y);
    const leadTime = Math.min(0.35, dist / pm.maxSpeed);
    const aimX = targetBolt.x + targetBolt.vx * leadTime;
    const aimY = targetBolt.y + targetBolt.vy * leadTime;
    const desiredAngle = Math.atan2(aimY - pm.y, aimX - pm.x);

    let angleDiff = desiredAngle - currentAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    const maxTurn = pm.turnRate * dt;
    currentAngle +=
      Math.abs(angleDiff) <= maxTurn
        ? angleDiff
        : Math.sign(angleDiff) * maxTurn;

    const currentSpeed = Math.min(
      pm.maxSpeed,
      Math.hypot(pm.vx, pm.vy) + 520 * dt
    );
    pm.vx = Math.cos(currentAngle) * currentSpeed;
    pm.vy = Math.sin(currentAngle) * currentSpeed;
    pm.x += pm.vx * dt;
    pm.y += pm.vy * dt;

    pm.trailTimer -= dt;
    if (pm.trailTimer <= 0) {
      pm.trailTimer = 0.025;
      sim._spawnParticles(pm.x, pm.y, "#38bdf8", 1);
    }

    if (Math.hypot(targetBolt.x - pm.x, targetBolt.y - pm.y) <= 14) {
      pm.dead = true;
      targetBolt.dead = true;
      sim.shockwaves.push({
        x: targetBolt.x,
        y: targetBolt.y,
        radius: 4,
        maxRadius: 26,
        alpha: 0.9,
        color: "#38bdf8",
      });
      sim._spawnParticles(targetBolt.x, targetBolt.y, "#e0f2fe", 6);
    }
  }
}
