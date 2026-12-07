import { ENTITY_TYPES, generateAsteroidShape } from "./EntityCatalog";
import { getPrestigeMultipliers } from "./MetaProgression";
import { formatCompact } from "../utils/formatters";

function isInsideArena(sim, ent) {
  return ent.x >= 0 && ent.x <= sim.width && ent.y >= 0 && ent.y <= sim.height;
}

export function resolveProjectileCollisions(sim) {
  for (const b of sim.projectiles) {
    if (b.dead) continue;
    for (const ent of sim.entities) {
      if (
        ent.dead ||
        ent.kind === "SUPPLY_POD" ||
        ent.spawnGrace > 0 ||
        !isInsideArena(sim, ent)
      ) {
        continue;
      }
      const dx = b.x - ent.x;
      const dy = b.y - ent.y;
      const hitDist = ent.radius + 5;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        b.dead = true;
        sim.stats.shotsHit += 1;
        const effectiveDmg = ent.armored
          ? Math.max(1, Math.round(b.damage * 0.78))
          : b.damage;
        ent.hp -= effectiveDmg;
        ent.flash = 1;
        sim._spawnParticles(b.x, b.y, ent.armored ? "#fbbf24" : "#38bdf8", 4);

        if (ent.hp <= 0) {
          killEntity(sim, ent, true);
        }
        break;
      }
    }
  }

  for (const m of sim.missiles) {
    if (m.dead) continue;
    for (const ent of sim.entities) {
      if (
        ent.dead ||
        ent.kind === "SUPPLY_POD" ||
        ent.spawnGrace > 0 ||
        !isInsideArena(sim, ent)
      ) {
        continue;
      }
      const dx = m.x - ent.x;
      const dy = m.y - ent.y;
      const hitDist = ent.radius + 7;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        m.dead = true;
        sim.shockwaves.push({
          x: m.x,
          y: m.y,
          radius: 6,
          maxRadius: m.splashRadius,
          alpha: 0.85,
          color: "#f59e0b",
        });
        sim._spawnParticles(m.x, m.y, "#f59e0b", 12);

        for (const other of sim.entities) {
          if (
            other.dead ||
            other.kind === "SUPPLY_POD" ||
            other.spawnGrace > 0 ||
            !isInsideArena(sim, other)
          ) {
            continue;
          }
          const splashDist = Math.hypot(other.x - m.x, other.y - m.y);
          if (splashDist <= m.splashRadius) {
            const falloff = other.id === ent.id ? 1.0 : 0.65;
            other.hp -= Math.round(m.damage * falloff);
            other.flash = 1;
            if (other.hp <= 0) {
              killEntity(sim, other, true);
            }
          }
        }
        break;
      }
    }
  }
}

export function killEntity(sim, ent, awardPoints) {
  if (ent.dead) return;
  ent.dead = true;

  splitAsteroid(sim, ent);
  splitMirvCarrier(sim, ent);

  if (ent.kind === "DREADNOUGHT") {
    sim.bossDefeated = true;
    sim.screenShake = 18;
    sim.shockwaves.push({
      x: ent.x,
      y: ent.y,
      radius: 14,
      maxRadius: 190,
      alpha: 1,
      color: "#fb923c",
    });
  }

  sim._spawnParticles(
    ent.x,
    ent.y,
    ent.color,
    ent.kind === "DREADNOUGHT" ? 45 : ent.kind === "ASTEROID" ? 10 : 18
  );
  sim.audio?.playExplosion(
    ent.kind === "MINE" || ent.kind === "PIRATE" || ent.kind === "DREADNOUGHT"
  );

  if (ent.kind === "MINE") {
    const chainRadius = 115;
    sim.shockwaves.push({
      x: ent.x,
      y: ent.y,
      radius: 10,
      maxRadius: chainRadius,
      alpha: 0.95,
      color: "#c084fc",
    });

    for (const other of sim.entities) {
      if (
        other.dead ||
        other.kind === "SUPPLY_POD" ||
        other.id === ent.id ||
        !isInsideArena(sim, other)
      ) {
        continue;
      }
      if (Math.hypot(other.x - ent.x, other.y - ent.y) <= chainRadius) {
        other.hp -= 65;
        if (other.hp <= 0) {
          killEntity(sim, other, true);
        }
      }
    }
  }

  if (awardPoints) {
    sim.stats.kills += 1;
    if (sim.stats.killsByKind && ent.kind in sim.stats.killsByKind) {
      sim.stats.killsByKind[ent.kind] += 1;
    }
    if (sim.lifetimeKillsByKind && ent.kind in sim.lifetimeKillsByKind) {
      sim.lifetimeKillsByKind[ent.kind] += 1;
    }

    if (!sim.isBonusMeteorRound) {
      sim.roundKills += ent.isFragment ? 0.5 : 1;
    }

    if (ent.points >= 50) {
      sim.stats.highValueKills += 1;
      sim.combo = Math.min(5.0, +(sim.combo + 0.25).toFixed(2));
      sim.comboTimer = 4.2;
    } else {
      sim.comboTimer = Math.max(sim.comboTimer, 2.2);
    }

    const { creditMult } = getPrestigeMultipliers(sim.meta?.quantumCores || 0);
    const pts = Math.round(ent.points * sim.combo);
    const cr = Math.round(
      ent.credits * (1 + (sim.round - 1) * 0.08) * creditMult
    );
    sim.score += pts;
    sim.credits += cr;
    sim.runCreditsEarned += cr;
    sim.stats.creditsEarned += cr;

    if (ent.kind === "SALVAGE") {
      const heal = Math.round(sim.getMaxShield() * 0.14);
      sim.shield = Math.min(sim.getMaxShield(), sim.shield + heal);
      if (sim.meta) {
        sim.meta.gems = (sim.meta.gems || 0) + 1;
      }
      sim._spawnFloatingText(
        ent.x,
        ent.y - 12,
        `+1 GEM • +${formatCompact(cr)} CR`,
        "#fbbf24"
      );
    } else if (ent.kind === "DREADNOUGHT") {
      sim._spawnFloatingText(
        ent.x,
        ent.y - 14,
        `BOSS DOWN • +${formatCompact(cr)} CR`,
        "#fb923c"
      );
    } else if (!ent.isFragment) {
      sim._spawnFloatingText(
        ent.x,
        ent.y,
        `+${formatCompact(cr)} CR`,
        sim.isBonusMeteorRound ? "#fca5a5" : ent.color
      );
    }
  }
}

function splitAsteroid(sim, parent) {
  if (parent.kind !== "ASTEROID" || (parent.splitTier || 0) <= 0) return;

  const childTier = parent.splitTier - 1;
  const childRadius =
    childTier === 1 ? 14 + Math.random() * 3 : 8.5 + Math.random() * 2.5;
  const childHp = Math.max(18, Math.round(parent.maxHp * 0.55));
  const baseAngle = Math.atan2(parent.vy, parent.vx);
  const parentSpeed = Math.hypot(parent.vx, parent.vy) || 55;

  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const spreadAngle = baseAngle + side * (0.52 + Math.random() * 0.32);
    const childSpeed = parentSpeed * (1.14 + Math.random() * 0.12);

    const perpAngle = baseAngle + (side * Math.PI) / 2;
    const offsetDist = childRadius * 0.65;

    sim.entities.push({
      id: sim.nextId++,
      kind: "ASTEROID",
      label: childTier === 1 ? "Chunk" : "Shard",
      points: Math.max(6, Math.round(parent.points * 0.65)),
      credits: Math.max(4, Math.round(parent.credits * 0.65)),
      hp: childHp,
      maxHp: childHp,
      radius: childRadius,
      damage: sim.isBonusMeteorRound
        ? 0
        : Math.max(6, Math.round(parent.damage * 0.65)),
      color: parent.color,
      x: parent.x + Math.cos(perpAngle) * offsetDist,
      y: parent.y + Math.sin(perpAngle) * offsetDist,
      vx: Math.cos(spreadAngle) * childSpeed,
      vy: Math.sin(spreadAngle) * childSpeed,
      maxSpeed: childSpeed,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 3.8,
      strafeDir: side,
      fireTimer: 99,
      age: 0,
      flash: 0,
      splitTier: childTier,
      isFragment: true,
      spawnGrace: 0.12,
      armored: false,
      elite: false,
      shapeOffsets: generateAsteroidShape(childTier === 1 ? 7 : 6),
      dead: false,
    });
  }
}

function splitMirvCarrier(sim, parent) {
  if (parent.kind !== "MIRV_CARRIER") return;

  const diff = sim.getDifficulty();
  const count = sim.round >= 6 || diff.level >= 15 ? 3 : 2;
  const baseAngle = Math.atan2(parent.vy, parent.vx);

  sim.shockwaves.push({
    x: parent.x,
    y: parent.y,
    radius: 8,
    maxRadius: 55,
    alpha: 0.9,
    color: "#fde047",
  });

  for (let i = 0; i < count; i++) {
    const spread = (i - (count - 1) / 2) * 0.75;
    const ejectAngle = baseAngle + spread;
    const dartSpeed =
      ENTITY_TYPES.DART.speed * (1 + (sim.round - 1) * 0.025) * diff.speedMult;

    const dartHp = Math.max(
      8,
      Math.round(
        ENTITY_TYPES.DART.baseHp * Math.pow(1.22, sim.round - 1) * diff.hpMult
      )
    );

    sim.entities.push({
      id: sim.nextId++,
      kind: "DART",
      label: "Micro-Dart",
      points: ENTITY_TYPES.DART.points,
      credits: ENTITY_TYPES.DART.credits,
      hp: dartHp,
      maxHp: dartHp,
      radius: ENTITY_TYPES.DART.radius,
      damage: ENTITY_TYPES.DART.damage,
      color: ENTITY_TYPES.DART.color,
      x: parent.x + Math.cos(ejectAngle) * 14,
      y: parent.y + Math.sin(ejectAngle) * 14,
      vx: Math.cos(ejectAngle) * (dartSpeed * 0.7),
      vy: Math.sin(ejectAngle) * (dartSpeed * 0.7),
      maxSpeed: dartSpeed,
      rot: ejectAngle,
      rotSpeed: 0,
      strafeDir: i % 2 === 0 ? 1 : -1,
      fireTimer: 99,
      age: 0,
      flash: 0,
      splitTier: 0,
      isFragment: true,
      spawnGrace: 0.14,
      armored: false,
      elite: false,
      dead: false,
    });
  }
}
