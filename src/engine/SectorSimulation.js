import {
  HULL_PROFILES,
  loadMeta,
  getPrestigeMultipliers,
  getDifficultyTuning,
  createEmptyKillLedger,
} from "./MetaProgression";

const ENTITY_TYPES = {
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
    baseHp: 85,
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

const BASE_MAX_LEVELS = {
  fireRate: 12,
  damage: 15,
  turnSpeed: 10,
  shield: 12,
  multiGun: 3, // Fixed visual hardpoints (ALT-1 -> PENTA-5)
  missiles: 5, // Fixed pod count
  tesla: 4, // Fixed chain targets
  patriot: 5, // Patriot anti-ballistic battery tier
};

function formatCompact(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs < 10_000) return Math.round(num).toLocaleString();

  const units = [
    { threshold: 1e12, suffix: "T" },
    { threshold: 1e9, suffix: "B" },
    { threshold: 1e6, suffix: "M" },
    { threshold: 1e3, suffix: "K" },
  ];

  for (const { threshold, suffix } of units) {
    if (abs >= threshold) {
      const scaled = num / threshold;
      const decimals = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      return `${Number(scaled.toFixed(decimals))}${suffix}`;
    }
  }
  return Math.round(num).toLocaleString();
}

export class SectorSimulation {
  constructor(audio, meta = loadMeta()) {
    this.audio = audio;
    this.meta = meta;
    this.width = 800;
    this.height = 800;
    this.nextId = 1;
    this.onRoundComplete = null;
    this.onGameOver = null;
    this.runCreditsEarned = 0;
    this.lifetimeKillsByKind = {
      ...createEmptyKillLedger(),
      ...(meta?.lifetimeKillsByKind || {}),
    };
    this.startRound(1, meta, false);
  }

  setBounds(width, height) {
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
  }

  getDifficulty() {
    return getDifficultyTuning(this.meta?.difficulty ?? 5);
  }

  getPendingQuantumCores() {
    const fromCr = Math.floor(Math.pow(this.runCreditsEarned / 140, 0.78));
    const fromRounds = Math.max(
      0,
      (this.round - 1) * 2 + (this.roundComplete ? 2 : 0)
    );
    return fromCr + fromRounds;
  }

  getLifetimeKillsSnapshot() {
    return { ...this.lifetimeKillsByKind };
  }

  startRound(roundNumber = 1, meta = this.meta, preserveLoadout = true) {
    this.meta = meta;
    this.round = roundNumber;
    this.isBossRound = roundNumber % 5 === 0;
    this.bossSpawned = false;
    this.bossDefeated = false;

    const diff = this.getDifficulty();
    const quotaScale = 1 + Math.max(0, diff.level - 5) * 0.08;
    const baseTarget = this.isBossRound
      ? 12 + roundNumber * 4
      : 15 +
        (roundNumber - 1) * 8 +
        Math.floor(Math.pow(roundNumber - 1, 1.4) * 4);

    this.roundKillTarget = Math.round(baseTarget * quotaScale);
    this.roundKills = 0;
    this.roundComplete = false;
    this.spawningHalted = false;
    this.mopUpTimer = 0;
    this.victoryDelayTimer = 0;

    const hull =
      HULL_PROFILES[meta?.selectedHull || "VANGUARD"] || HULL_PROFILES.VANGUARD;
    const shipLvl = meta?.shipLevel || 1;
    const perm = meta?.permanentUpgrades || {};

    this.hullProfile = hull;
    this.mutator = this._rollRoundMutator(roundNumber);

    if (!preserveLoadout || !this.upgrades) {
      this.score = 0;
      this.runCreditsEarned = 0;
      this.credits = (shipLvl - 1) * 35 + (perm.startingCr || 0) * 50;
      this.upgrades = {
        fireRate: Math.floor((shipLvl - 1) / 3),
        damage: Math.floor((shipLvl - 1) / 2),
        turnSpeed: Math.floor((shipLvl - 1) / 3),
        shield: 0,
        multiGun: hull.bonuses.multiGun,
        missiles: hull.bonuses.missiles,
        tesla: hull.bonuses.tesla,
        patriot: hull.bonuses.patriot || 0,
      };
      this.shield = this.getMaxShield();
    } else {
      if (typeof this.upgrades.patriot !== "number") {
        this.upgrades.patriot = hull.bonuses.patriot || 0;
      }
      const repair = this.gameOver
        ? this.getMaxShield()
        : Math.round(this.getMaxShield() * 0.35);
      this.shield = Math.min(
        this.getMaxShield(),
        Math.max(this.shield, 0) + repair
      );
    }

    this.combo = 1.0;
    this.comboTimer = 0;
    this.spawnTimer = 0.5;
    this.turretAngle = -Math.PI / 2;
    this.barrelToggle = 1;
    this.fireCooldown = 0;
    this.missileCooldown = 1.2;
    this.teslaCooldown = 1.0;
    this.patriotCooldown = 0.6;
    this.empCooldown = 0;
    this.empMaxCooldown = 14;
    this.hitFlash = 0;
    this.hitAngle = 0;
    this.screenShake = 0;
    this.gameOver = false;
    this.destroyTimer = 0;

    this.entities = [];
    this.projectiles = [];
    this.missiles = [];
    this.patriotMissiles = [];
    this.teslaArcs = [];
    this.enemyBolts = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];

    this.stats = {
      kills: 0,
      highValueKills: 0,
      shotsFired: 0,
      shotsHit: 0,
      creditsEarned: 0,
      killsByKind: createEmptyKillLedger(),
    };
  }

  _rollRoundMutator(round) {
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

  getFireRate() {
    const lvl = this.upgrades.fireRate;
    const mult = this.hullProfile?.bonuses?.fireRateMult || 1.0;
    return (4.5 + 9.5 * (1 - Math.exp(-0.12 * lvl))) * mult;
  }

  getDamage() {
    const lvl = this.upgrades.damage;
    const { damageMult } = getPrestigeMultipliers(this.meta?.quantumCores || 0);
    const raw = 24 + lvl * 11 + Math.pow(lvl, 1.35) * 2.2;
    return Math.round(raw * damageMult);
  }

  getTurnSpeed() {
    const lvl = this.upgrades.turnSpeed;
    return 4.8 + lvl * 1.45;
  }

  getMaxShield() {
    const lvl = this.upgrades.shield;
    const shipLvl = this.meta?.shipLevel || 1;
    const permArmor = (this.meta?.permanentUpgrades?.chassisArmor || 0) * 25;
    const mult = this.hullProfile?.bonuses?.shieldMult || 1.0;
    return Math.round((100 + (shipLvl - 1) * 20 + permArmor + lvl * 35) * mult);
  }

  getBulletSpeed() {
    return 620 + this.upgrades.damage * 14;
  }

  getPatriotSalvoSize() {
    const lvl = this.upgrades.patriot || 0;
    if (lvl <= 0) return 0;
    const prestigeBonus = Math.floor((this.meta?.prestigeCount || 0) / 2);
    return lvl + prestigeBonus;
  }

  getMaxLevel(key) {
    const base = BASE_MAX_LEVELS[key] ?? 99;
    if (
      key === "multiGun" ||
      key === "missiles" ||
      key === "tesla" ||
      key === "patriot"
    ) {
      return base;
    }
    const shipBonus = Math.max(0, (this.meta?.shipLevel || 1) - 1) * 2;
    const prestigeBonus = (this.meta?.prestigeCount || 0) * 3;
    return base + shipBonus + prestigeBonus;
  }

  isMaxed(key) {
    return (this.upgrades[key] || 0) >= this.getMaxLevel(key);
  }

  getUpgradeCost(key) {
    const base = {
      fireRate: 60,
      damage: 65,
      turnSpeed: 50,
      shield: 55,
      multiGun: 180,
      missiles: 160,
      tesla: 150,
      patriot: 170,
    }[key];
    const mult =
      key === "multiGun" ||
      key === "missiles" ||
      key === "tesla" ||
      key === "patriot"
        ? 1.85
        : 1.44;
    const lvl = this.upgrades[key] || 0;
    return Math.round(base * Math.pow(mult, lvl));
  }

  buyUpgrade(key) {
    if (
      this.gameOver ||
      this.roundComplete ||
      !(key in this.upgrades) ||
      this.isMaxed(key)
    ) {
      return false;
    }
    const cost = this.getUpgradeCost(key);
    if (this.credits < cost) return false;

    this.credits -= cost;
    this.upgrades[key] += 1;

    if (key === "shield") {
      this.shield = Math.min(this.getMaxShield(), this.shield + 45);
    }
    if (key === "missiles" && this.upgrades.missiles === 1) {
      this.missileCooldown = 0.2;
    }
    if (key === "tesla" && this.upgrades.tesla === 1) {
      this.teslaCooldown = 0.2;
    }
    if (key === "patriot" && this.upgrades.patriot === 1) {
      this.patriotCooldown = 0.15;
    }

    this.audio?.playUpgrade();
    this._spawnFloatingText(
      this.width / 2,
      this.height / 2 - 40,
      `${key.toUpperCase()} LV ${this.upgrades[key]}`,
      "#34d399"
    );
    return true;
  }

  applyCommand({ aimAngle, fire, triggerEmp }, dt) {
    if (this.gameOver || this.roundComplete) return;

    if (typeof aimAngle === "number" && Number.isFinite(aimAngle)) {
      let diff = aimAngle - this.turretAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxStep = this.getTurnSpeed() * dt;
      if (Math.abs(diff) <= maxStep) {
        this.turretAngle = aimAngle;
      } else {
        this.turretAngle += Math.sign(diff) * maxStep;
      }
    }

    if (fire && this.fireCooldown <= 0) {
      this._fireBolt();
      this.fireCooldown = 1 / this.getFireRate();
    }

    if (triggerEmp && this.empCooldown <= 0) {
      this._detonateEmpPulse();
    }
  }

  _spawnSingleProjectile(
    forwardDist,
    lateralOffset,
    angleOffset = 0,
    dmgScale = 1
  ) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const speed = this.getBulletSpeed();
    const angle = this.turretAngle + angleOffset;

    const perpX = -Math.sin(this.turretAngle) * lateralOffset;
    const perpY = Math.cos(this.turretAngle) * lateralOffset;

    this.projectiles.push({
      id: this.nextId++,
      x: cx + Math.cos(this.turretAngle) * forwardDist + perpX,
      y: cy + Math.sin(this.turretAngle) * forwardDist + perpY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: Math.round(this.getDamage() * dmgScale),
      life: 1.5,
      dead: false,
    });
    this.stats.shotsFired += 1;
  }

  _fireBolt() {
    const gunTier = this.upgrades.multiGun;

    if (gunTier === 0) {
      this._spawnSingleProjectile(26, 7 * this.barrelToggle, 0, 1.0);
      this.barrelToggle *= -1;
    } else if (gunTier === 1) {
      this._spawnSingleProjectile(26, -7, 0, 0.85);
      this._spawnSingleProjectile(26, 7, 0, 0.85);
    } else if (gunTier === 2) {
      this._spawnSingleProjectile(26, -7, 0, 0.8);
      this._spawnSingleProjectile(26, 7, 0, 0.8);
      this._spawnSingleProjectile(16, -15, -0.045, 0.65);
      this._spawnSingleProjectile(16, 15, 0.045, 0.65);
    } else {
      this._spawnSingleProjectile(29, 0, 0, 1.0);
      this._spawnSingleProjectile(26, -7, -0.02, 0.75);
      this._spawnSingleProjectile(26, 7, 0.02, 0.75);
      this._spawnSingleProjectile(16, -15, -0.065, 0.6);
      this._spawnSingleProjectile(16, 15, 0.065, 0.6);
    }

    this.audio?.playFire();
  }

  _launchMissileSalvo() {
    const lvl = this.upgrades.missiles;

    if (lvl <= 0) return;

    const visibleTargets = this.entities.filter(
      (e) =>
        !e.dead &&
        e.x >= 0 &&
        e.x <= this.width &&
        e.y >= 0 &&
        e.y <= this.height
    );
    if (!visibleTargets.length) return;

    const cx = this.width / 2;
    const cy = this.height / 2;
    const extraPods = this.meta?.quantumTech?.auxMissiles || 0;
    const salvoCount = Math.min(lvl, 4) + extraPods;

    const inboundDmgByTarget = new Map();
    for (const m of this.missiles) {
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

    // /const salvoCount = Math.min(lvl, 4);
    const { damageMult } = getPrestigeMultipliers(this.meta?.quantumCores || 0);

    for (let i = 0; i < salvoCount; i++) {
      const target = ranked[i % ranked.length];
      const side = i % 2 === 0 ? -1 : 1;
      const launchAngle = this.turretAngle + side * (0.65 + i * 0.18);
      const speed = 180;
      const missileDamage = Math.round(
        (55 + lvl * 26 + this.upgrades.damage * 7) * damageMult
      );

      this.missiles.push({
        id: this.nextId++,
        x: cx + Math.cos(launchAngle) * 18,
        y: cy + Math.sin(launchAngle) * 18,
        vx: Math.cos(launchAngle) * speed,
        vy: Math.sin(launchAngle) * speed,
        maxSpeed: 410 + lvl * 25,
        turnRate: 6.5 + lvl * 0.8,
        damage: missileDamage,
        splashRadius: 58 + lvl * 8,
        targetId: target.id,
        life: 3.4,
        trailTimer: 0,
        dead: false,
      });
    }
  }

  _launchPatriotInterceptors() {
    const salvoSize = this.getPatriotSalvoSize();
    if (salvoSize <= 0 || !this.enemyBolts.length) return;

    const cx = this.width / 2;
    const cy = this.height / 2;

    const assignedBoltIds = new Set();
    for (const pm of this.patriotMissiles) {
      if (!pm.dead && pm.targetBoltId) {
        assignedBoltIds.add(pm.targetBoltId);
      }
    }

    const candidates = this.enemyBolts
      .filter((eb) => !eb.dead && !assignedBoltIds.has(eb.id))
      .map((eb) => ({ bolt: eb, dist: Math.hypot(eb.x - cx, eb.y - cy) }))
      .filter((item) => item.dist > 34)
      .sort((a, b) => a.dist - b.dist);

    if (!candidates.length) return;

    const lvl = this.upgrades.patriot || 1;
    const count = Math.min(salvoSize, candidates.length);

    for (let i = 0; i < count; i++) {
      const targetBolt = candidates[i].bolt;
      const angleToBolt = Math.atan2(targetBolt.y - cy, targetBolt.x - cx);
      const spread = (i - (count - 1) / 2) * 0.25;
      const launchAngle = angleToBolt + spread;
      const speed = 340;

      this.patriotMissiles.push({
        id: this.nextId++,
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

  _triggerTeslaArc() {
    const lvl = this.upgrades.tesla;
    if (lvl <= 0) return;

    const cx = this.width / 2;
    const cy = this.height / 2;
    const range = 135 + lvl * 24;

    const candidates = this.entities
      .filter((e) => !e.dead && e.kind !== "SALVAGE")
      .map((e) => ({ ent: e, dist: Math.hypot(e.x - cx, e.y - cy) }))
      .filter((item) => item.dist <= range)
      .sort((a, b) => a.dist - b.dist);

    if (!candidates.length) return;

    const maxTargets = Math.min(lvl, candidates.length);
    const { damageMult } = getPrestigeMultipliers(this.meta?.quantumCores || 0);
    let prevX = cx;
    let prevY = cy;

    for (let i = 0; i < maxTargets; i++) {
      const target = candidates[i].ent;
      if (target.dead) continue;

      const arcDmg = Math.round((28 + lvl * 18) * damageMult);
      target.hp -= arcDmg;
      target.flash = 1;
      target.vx *= 0.82;
      target.vy *= 0.82;

      this.teslaArcs.push({
        x1: prevX,
        y1: prevY,
        x2: target.x,
        y2: target.y,
        life: 0.16,
      });

      prevX = target.x;
      prevY = target.y;

      if (target.hp <= 0) {
        this._killEntity(target, true);
      }
    }
  }

  _detonateEmpPulse() {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const blastRadius = Math.min(this.width, this.height) * 0.36;

    this.empCooldown = this.empMaxCooldown;
    this.screenShake = 10;
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 16,
      maxRadius: blastRadius,
      alpha: 1,
      color: "#22d3ee",
    });
    this.audio?.playEmp();

    for (const eb of this.enemyBolts) {
      if (!eb.dead && Math.hypot(eb.x - cx, eb.y - cy) <= blastRadius) {
        eb.dead = true;
      }
    }

    for (const ent of this.entities) {
      if (ent.dead) continue;
      const dx = ent.x - cx;
      const dy = ent.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= blastRadius) {
        if (ent.kind === "ASTEROID" || ent.kind === "DART") {
          this._killEntity(ent, false);
        } else {
          const push = (1 - dist / blastRadius) * 190 + 60;
          const ang = Math.atan2(dy, dx);
          ent.vx += Math.cos(ang) * push;
          ent.vy += Math.sin(ang) * push;
          ent.hp -= 35;
          if (ent.hp <= 0) this._killEntity(ent, true);
        }
      }
    }
  }

  step(dt) {
    const clampedDt = Math.min(dt, 0.05);
    const cx = this.width / 2;
    const cy = this.height / 2;
    const diff = this.getDifficulty();

    if (this.fireCooldown > 0) this.fireCooldown -= clampedDt;
    if (this.empCooldown > 0) this.empCooldown -= clampedDt;
    if (this.hitFlash > 0)
      this.hitFlash = Math.max(0, this.hitFlash - clampedDt * 2.5);
    if (this.screenShake > 0)
      this.screenShake = Math.max(0, this.screenShake - clampedDt * 28);

    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) this.combo = 1.0;
    }

    this._updateEffects(clampedDt);

    if (this.gameOver || this.roundComplete) {
      if (this.gameOver) this.destroyTimer += clampedDt;
      return;
    }

    // Autonomous Heat-Seeking Missile Pod Timer
    if (this.upgrades.missiles > 0) {
      this.missileCooldown -= clampedDt;
      const hasVisibleTargets = this.entities.some(
        (e) =>
          !e.dead &&
          e.x >= 0 &&
          e.x <= this.width &&
          e.y >= 0 &&
          e.y <= this.height
      );
      if (this.missileCooldown <= 0 && hasVisibleTargets) {
        this._launchMissileSalvo();
        this.missileCooldown = Math.max(
          1.25,
          3.1 - this.upgrades.missiles * 0.35
        );
      }
    }

    // Autonomous Patriot Anti-Ballistic Interceptor Timer
    if ((this.upgrades.patriot || 0) > 0) {
      this.patriotCooldown -= clampedDt;
      if (this.patriotCooldown <= 0 && this.enemyBolts.length > 0) {
        this._launchPatriotInterceptors();
        this.patriotCooldown = Math.max(
          0.32,
          1.05 - this.upgrades.patriot * 0.14
        );
      }
    }

    // Autonomous Point-Defense Tesla Coil Timer
    if (this.upgrades.tesla > 0) {
      this.teslaCooldown -= clampedDt;
      if (this.teslaCooldown <= 0 && this.entities.length > 0) {
        this._triggerTeslaArc();
        this.teslaCooldown = Math.max(0.55, 1.55 - this.upgrades.tesla * 0.22);
      }
    }

    // Boss Dreadnought Warp-In on every 5th round
    if (
      this.isBossRound &&
      !this.bossSpawned &&
      this.roundKills >= this.roundKillTarget - 1
    ) {
      this._spawnBossDreadnought();
    }

    // Halt spawning once quota and any boss are cleared so field sweeps clean
    const remainingQuota = Math.max(0, this.roundKillTarget - this.roundKills);
    if (remainingQuota <= 0 && (!this.isBossRound || this.bossDefeated)) {
      this.spawningHalted = true;
    }

    // Continuous Round Spawning with End-of-Round Tapering
    if (!this.spawningHalted) {
      this.spawnTimer -= clampedDt;
      if (this.spawnTimer <= 0) {
        const progressRatio =
          this.roundKills / Math.max(1, this.roundKillTarget);
        const isTapering = progressRatio >= 0.75 || this.bossSpawned;

        const baseCluster = isTapering
          ? 1
          : this.round >= 3 && Math.random() < 0.38
          ? 3
          : this.round >= 2
          ? 2
          : 1;

        const maxNeeded = Math.max(1, Math.ceil(remainingQuota));
        const clusterSize = Math.min(
          maxNeeded,
          Math.max(1, baseCluster + (isTapering ? 0 : diff.clusterBonus))
        );

        const baseAngle = Math.random() * Math.PI * 2;
        for (let i = 0; i < clusterSize; i++) {
          this._spawnEntity(baseAngle + (i - (clusterSize - 1) / 2) * 0.28);
        }

        const baseInterval = Math.max(0.45, 1.42 - this.round * 0.085);
        const taperMult = isTapering ? 1.65 : 1.0;
        this.spawnTimer =
          (this.bossSpawned ? baseInterval * 1.9 : baseInterval) *
          diff.spawnIntervalMult *
          taperMult;
      }
    }

    // Move player projectiles
    for (const b of this.projectiles) {
      if (b.dead) continue;
      b.x += b.vx * clampedDt;
      b.y += b.vy * clampedDt;
      b.life -= clampedDt;
      if (
        b.life <= 0 ||
        b.x < -40 ||
        b.x > this.width + 40 ||
        b.y < -40 ||
        b.y > this.height + 40
      ) {
        b.dead = true;
      }
    }

    // Move & guide Heat-Seeking Missiles
    for (const m of this.missiles) {
      if (m.dead) continue;
      m.life -= clampedDt;
      if (m.life <= 0) {
        m.dead = true;
        continue;
      }

      let target = this.entities.find((e) => !e.dead && e.id === m.targetId);
      if (!target) {
        let bestDist = Infinity;
        for (const e of this.entities) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - m.x, e.y - m.y);
          if (d < bestDist) {
            bestDist = d;
            target = e;
          }
        }
        if (target) m.targetId = target.id;
      }

      let currentAngle = Math.atan2(m.vy, m.vx);
      if (target) {
        const dist = Math.hypot(target.x - m.x, target.y - m.y);
        const leadTime = Math.min(0.6, dist / m.maxSpeed);
        const aimX = target.x + target.vx * leadTime;
        const aimY = target.y + target.vy * leadTime;
        const desiredAngle = Math.atan2(aimY - m.y, aimX - m.x);

        let angleDiff = desiredAngle - currentAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        const maxTurn = m.turnRate * clampedDt;
        currentAngle +=
          Math.abs(angleDiff) <= maxTurn
            ? angleDiff
            : Math.sign(angleDiff) * maxTurn;
      }

      const currentSpeed = Math.min(
        m.maxSpeed,
        Math.hypot(m.vx, m.vy) + 320 * clampedDt
      );
      m.vx = Math.cos(currentAngle) * currentSpeed;
      m.vy = Math.sin(currentAngle) * currentSpeed;
      m.x += m.vx * clampedDt;
      m.y += m.vy * clampedDt;

      m.trailTimer -= clampedDt;
      if (m.trailTimer <= 0) {
        m.trailTimer = 0.03;
        this._spawnParticles(m.x, m.y, "#f59e0b", 1);
      }
    }

    // Move & guide Patriot Anti-Ballistic Interceptors
    for (const pm of this.patriotMissiles) {
      if (pm.dead) continue;
      pm.life -= clampedDt;
      if (pm.life <= 0) {
        pm.dead = true;
        continue;
      }

      let targetBolt = this.enemyBolts.find(
        (eb) => !eb.dead && eb.id === pm.targetBoltId
      );
      if (!targetBolt) {
        let bestDist = Infinity;
        for (const eb of this.enemyBolts) {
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
      const maxTurn = pm.turnRate * clampedDt;
      currentAngle +=
        Math.abs(angleDiff) <= maxTurn
          ? angleDiff
          : Math.sign(angleDiff) * maxTurn;

      const currentSpeed = Math.min(
        pm.maxSpeed,
        Math.hypot(pm.vx, pm.vy) + 520 * clampedDt
      );
      pm.vx = Math.cos(currentAngle) * currentSpeed;
      pm.vy = Math.sin(currentAngle) * currentSpeed;
      pm.x += pm.vx * clampedDt;
      pm.y += pm.vy * clampedDt;

      pm.trailTimer -= clampedDt;
      if (pm.trailTimer <= 0) {
        pm.trailTimer = 0.025;
        this._spawnParticles(pm.x, pm.y, "#38bdf8", 1);
      }

      // Mid-air intercept check
      const interceptDist = Math.hypot(
        targetBolt.x - pm.x,
        targetBolt.y - pm.y
      );
      if (interceptDist <= 14) {
        pm.dead = true;
        targetBolt.dead = true;
        this.shockwaves.push({
          x: targetBolt.x,
          y: targetBolt.y,
          radius: 4,
          maxRadius: 26,
          alpha: 0.9,
          color: "#38bdf8",
        });
        this._spawnParticles(targetBolt.x, targetBolt.y, "#e0f2fe", 6);
      }
    }

    // Move enemy plasma bolts
    for (const eb of this.enemyBolts) {
      if (eb.dead) continue;
      eb.x += eb.vx * clampedDt;
      eb.y += eb.vy * clampedDt;
      if (Math.hypot(eb.x - cx, eb.y - cy) < 22) {
        eb.dead = true;
        this._damageShip(eb.damage, Math.atan2(eb.y - cy, eb.x - cx));
      } else if (
        eb.x < -50 ||
        eb.x > this.width + 50 ||
        eb.y < -50 ||
        eb.y > this.height + 50
      ) {
        eb.dead = true;
      }
    }

    // Move entities & AI behaviors
    for (const ent of this.entities) {
      if (ent.dead) continue;
      if (ent.spawnGrace > 0) {
        ent.spawnGrace = Math.max(0, ent.spawnGrace - clampedDt);
      }
      ent.rot += ent.rotSpeed * clampedDt;

      if (ent.kind === "DART") {
        if (ent.age > 0.22) {
          const toCenter = Math.atan2(cy - ent.y, cx - ent.x);
          ent.vx +=
            (Math.cos(toCenter) * ent.maxSpeed - ent.vx) *
            Math.min(1, clampedDt * 6.5);
          ent.vy +=
            (Math.sin(toCenter) * ent.maxSpeed - ent.vy) *
            Math.min(1, clampedDt * 6.5);
        }
        ent.rot = Math.atan2(ent.vy, ent.vx);
      } else if (ent.kind === "DREADNOUGHT") {
        const dx = cx - ent.x;
        const dy = cy - ent.y;
        const dist = Math.hypot(dx, dy) || 1;
        const desiredOrbit = Math.min(this.width, this.height) * 0.35;
        const radialPull = dist > desiredOrbit ? 0.65 : -0.25;
        const tangentX = -dy / dist;
        const tangentY = dx / dist;

        ent.jankTimer = (ent.jankTimer || 0.8) - clampedDt;
        if (ent.jankTimer <= 0) {
          ent.jankTimer =
            (0.75 + Math.random() * 0.85) * diff.enemyFireCooldownMult;
          ent.strafeDir = Math.random() < 0.5 ? -1 : 1;
          ent.x += tangentX * ent.strafeDir * 16;
          ent.y += tangentY * ent.strafeDir * 16;
          this._spawnParticles(ent.x, ent.y, "#fb923c", 6);
        }

        const wiggle = Math.sin(ent.age * 13) * 95;
        const targetVx =
          ((dx / dist) * radialPull + tangentX * ent.strafeDir * 1.15) *
            ent.maxSpeed +
          tangentX * wiggle;
        const targetVy =
          ((dy / dist) * radialPull + tangentY * ent.strafeDir * 1.15) *
            ent.maxSpeed +
          tangentY * wiggle;

        ent.vx += (targetVx - ent.vx) * Math.min(1, clampedDt * 5.5);
        ent.vy += (targetVy - ent.vy) * Math.min(1, clampedDt * 5.5);
        ent.rot = Math.atan2(dy, dx);

        ent.fireTimer -= clampedDt;
        if (ent.fireTimer <= 0) {
          ent.fireTimer =
            Math.max(0.75, 1.5 - this.round * 0.04) *
            diff.enemyFireCooldownMult;
          const aim = Math.atan2(dy, dx);
          const spreads = diff.level >= 14 ? [-0.2, 0, 0.2] : [-0.14, 0.14];
          for (const spread of spreads) {
            const boltSpeed = (205 + this.round * 5) * diff.boltSpeedMult;
            this.enemyBolts.push({
              id: this.nextId++,
              x: ent.x + Math.cos(aim + spread) * 24,
              y: ent.y + Math.sin(aim + spread) * 24,
              vx: Math.cos(aim + spread) * boltSpeed,
              vy: Math.sin(aim + spread) * boltSpeed,
              damage: Math.round(
                (16 + this.round * 1.4) * diff.damageTakenMult
              ),
              dead: false,
            });
          }
        }
      } else if (ent.kind === "PIRATE") {
        const dx = cx - ent.x;
        const dy = cy - ent.y;
        const dist = Math.hypot(dx, dy) || 1;
        const desiredOrbit = Math.min(this.width, this.height) * 0.34;
        const radialPull = dist > desiredOrbit ? 0.55 : -0.15;
        const tangentX = -dy / dist;
        const tangentY = dx / dist;
        const targetVx =
          ((dx / dist) * radialPull + tangentX * ent.strafeDir * 0.85) *
          ent.maxSpeed;
        const targetVy =
          ((dy / dist) * radialPull + tangentY * ent.strafeDir * 0.85) *
          ent.maxSpeed;
        ent.vx += (targetVx - ent.vx) * Math.min(1, clampedDt * 2.5);
        ent.vy += (targetVy - ent.vy) * Math.min(1, clampedDt * 2.5);

        const maxEngageRange =
          Math.min(this.width, this.height) * (diff.level >= 14 ? 0.56 : 0.46);
        ent.fireTimer -= clampedDt;
        if (ent.fireTimer <= 0 && dist < maxEngageRange) {
          ent.fireTimer =
            Math.max(1.1, 2.7 - this.round * 0.1) * diff.enemyFireCooldownMult;
          const boltSpeed = (165 + this.round * 6) * diff.boltSpeedMult;
          this.enemyBolts.push({
            id: this.nextId++,
            x: ent.x,
            y: ent.y,
            vx: (dx / dist) * boltSpeed,
            vy: (dy / dist) * boltSpeed,
            damage: Math.round((12 + this.round * 1.5) * diff.damageTakenMult),
            dead: false,
          });
        }
      }

      ent.x += ent.vx * clampedDt;
      ent.y += ent.vy * clampedDt;

      // During end-of-round mop-up, prune any entity that drifts off-screen
      if (this.spawningHalted) {
        const offScreen =
          ent.x < -12 ||
          ent.x > this.width + 12 ||
          ent.y < -12 ||
          ent.y > this.height + 12;
        if (offScreen && ent.age > 0.8) {
          ent.dead = true;
          continue;
        }
      } else if (ent.kind === "SALVAGE") {
        const margin = 70;
        if (
          ent.age > 2.5 &&
          (ent.x < -margin ||
            ent.x > this.width + margin ||
            ent.y < -margin ||
            ent.y > this.height + margin)
        ) {
          ent.dead = true;
          continue;
        }
      }

      ent.age += clampedDt;

      const distToCenter = Math.hypot(ent.x - cx, ent.y - cy);
      if (distToCenter < ent.radius + 20) {
        ent.dead = true;
        if (ent.kind !== "SALVAGE") {
          const roundDmgScale =
            (1 + (this.round - 1) * 0.1) * diff.damageTakenMult;
          this._damageShip(
            Math.round(ent.damage * roundDmgScale),
            Math.atan2(ent.y - cy, ent.x - cx)
          );
          this._spawnParticles(ent.x, ent.y, ent.color, 14);
        }
      }
    }

    // MARK-AND-SWEEP COLLISION: Railgun Projectiles
    for (const b of this.projectiles) {
      if (b.dead) continue;
      for (const ent of this.entities) {
        if (ent.dead || ent.spawnGrace > 0) continue;
        const dx = b.x - ent.x;
        const dy = b.y - ent.y;
        const hitDist = ent.radius + 5;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          b.dead = true;
          this.stats.shotsHit += 1;
          ent.hp -= b.damage;
          ent.flash = 1;
          this._spawnParticles(b.x, b.y, "#38bdf8", 4);

          if (ent.hp <= 0) {
            this._killEntity(ent, true);
          }
          break;
        }
      }
    }

    // MARK-AND-SWEEP COLLISION: Heat-Seeking Missiles + Splash Damage
    for (const m of this.missiles) {
      if (m.dead) continue;
      for (const ent of this.entities) {
        if (ent.dead || ent.spawnGrace > 0) continue;
        const dx = m.x - ent.x;
        const dy = m.y - ent.y;
        const hitDist = ent.radius + 7;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          m.dead = true;
          this.shockwaves.push({
            x: m.x,
            y: m.y,
            radius: 6,
            maxRadius: m.splashRadius,
            alpha: 0.85,
            color: "#f59e0b",
          });
          this._spawnParticles(m.x, m.y, "#f59e0b", 12);

          for (const other of this.entities) {
            if (other.dead || other.spawnGrace > 0) continue;
            const splashDist = Math.hypot(other.x - m.x, other.y - m.y);
            if (splashDist <= m.splashRadius) {
              const falloff = other.id === ent.id ? 1.0 : 0.65;
              other.hp -= Math.round(m.damage * falloff);
              other.flash = 1;
              if (other.hp <= 0) {
                this._killEntity(other, true);
              }
            }
          }
          break;
        }
      }
    }

    // Single-pass sweep
    this.projectiles = this.projectiles.filter((b) => !b.dead);
    this.missiles = this.missiles.filter((m) => !m.dead);
    this.patriotMissiles = this.patriotMissiles.filter((pm) => !pm.dead);
    this.enemyBolts = this.enemyBolts.filter((eb) => !eb.dead);
    this.entities = this.entities.filter((e) => !e.dead);

    // Clean-Field Victory Check with Mop-Up Failsafe
    const bossClearedOk = !this.isBossRound || this.bossDefeated;
    if (
      this.roundKills >= this.roundKillTarget &&
      bossClearedOk &&
      !this.roundComplete &&
      !this.gameOver
    ) {
      this.mopUpTimer += clampedDt;

      // After 2.5s of mop-up, silently clear any unreachable/off-screen stragglers
      if (this.mopUpTimer >= 2.5 && this.entities.length > 0) {
        this.entities = [];
      }

      if (this.entities.length === 0) {
        this.victoryDelayTimer += clampedDt;
        if (this.victoryDelayTimer >= 0.55) {
          this._completeRound();
        }
      }
    }
  }

  _completeRound() {
    if (this.roundComplete || this.gameOver) return;
    this.roundComplete = true;
    this.enemyBolts = [];
    this.patriotMissiles = [];
    this.audio?.playLevelUp();

    const diff = this.getDifficulty();
    const baseGems = 6 + this.round * 4;
    const triageBonus = Math.round(
      (this.stats.highValueKills / Math.max(1, this.stats.kills)) * 6
    );
    const unspentCrBonus = Math.floor(this.credits / 180);
    const bossMult = this.isBossRound ? 2.0 : 1.0;
    const mutatorMult = this.mutator?.id === "PIRATE_SURGE" ? 1.25 : 1.0;
    const gemMagnetMult =
      1 + (this.meta?.permanentUpgrades?.gemMagnet || 0) * 0.1;

    const gemsEarned = Math.max(
      5,
      Math.round(
        (baseGems + triageBonus + unspentCrBonus) *
          bossMult *
          mutatorMult *
          gemMagnetMult *
          diff.gemBonusMult
      )
    );

    if (this.onRoundComplete) {
      this.onRoundComplete({
        round: this.round,
        kills: Math.floor(this.roundKills),
        target: this.roundKillTarget,
        score: this.score,
        gemsEarned,
        pendingCores: this.getPendingQuantumCores(),
      });
    }
  }

  _killEntity(ent, awardPoints) {
    if (ent.dead) return;
    ent.dead = true;

    this._splitAsteroid(ent);
    this._splitMirvCarrier(ent);

    if (ent.kind === "DREADNOUGHT") {
      this.bossDefeated = true;
      this.screenShake = 18;
      this.shockwaves.push({
        x: ent.x,
        y: ent.y,
        radius: 14,
        maxRadius: 190,
        alpha: 1,
        color: "#fb923c",
      });
    }

    this._spawnParticles(
      ent.x,
      ent.y,
      ent.color,
      ent.kind === "DREADNOUGHT" ? 45 : ent.kind === "ASTEROID" ? 10 : 18
    );
    this.audio?.playExplosion(
      ent.kind === "MINE" || ent.kind === "PIRATE" || ent.kind === "DREADNOUGHT"
    );

    if (ent.kind === "MINE") {
      const chainRadius = 115;
      this.shockwaves.push({
        x: ent.x,
        y: ent.y,
        radius: 10,
        maxRadius: chainRadius,
        alpha: 0.95,
        color: "#c084fc",
      });

      for (const other of this.entities) {
        if (other.dead || other.id === ent.id) continue;
        if (Math.hypot(other.x - ent.x, other.y - ent.y) <= chainRadius) {
          other.hp -= 65;
          if (other.hp <= 0) {
            this._killEntity(other, true);
          }
        }
      }
    }

    if (awardPoints) {
      this.stats.kills += 1;
      if (this.stats.killsByKind && ent.kind in this.stats.killsByKind) {
        this.stats.killsByKind[ent.kind] += 1;
      }
      if (this.lifetimeKillsByKind && ent.kind in this.lifetimeKillsByKind) {
        this.lifetimeKillsByKind[ent.kind] += 1;
      }

      this.roundKills += ent.isFragment ? 0.5 : 1;

      if (ent.points >= 50) {
        this.stats.highValueKills += 1;
        this.combo = Math.min(5.0, +(this.combo + 0.25).toFixed(2));
        this.comboTimer = 4.2;
      } else {
        this.comboTimer = Math.max(this.comboTimer, 2.2);
      }

      const { creditMult } = getPrestigeMultipliers(
        this.meta?.quantumCores || 0
      );
      const pts = Math.round(ent.points * this.combo);
      const cr = Math.round(
        ent.credits * (1 + (this.round - 1) * 0.08) * creditMult
      );
      this.score += pts;
      this.credits += cr;
      this.runCreditsEarned += cr;
      this.stats.creditsEarned += cr;

      if (ent.kind === "SALVAGE") {
        const heal = Math.round(this.getMaxShield() * 0.14);
        this.shield = Math.min(this.getMaxShield(), this.shield + heal);
        if (this.meta) {
          this.meta.gems = (this.meta.gems || 0) + 1;
        }
        this._spawnFloatingText(
          ent.x,
          ent.y - 12,
          `+1 GEM • +${formatCompact(cr)} CR`,
          "#fbbf24"
        );
      } else if (ent.kind === "DREADNOUGHT") {
        this._spawnFloatingText(
          ent.x,
          ent.y - 14,
          `BOSS DOWN • +${formatCompact(cr)} CR`,
          "#fb923c"
        );
      } else if (!ent.isFragment) {
        this._spawnFloatingText(
          ent.x,
          ent.y,
          `+${formatCompact(cr)} CR`,
          ent.color
        );
      }
    }
  }

  _splitAsteroid(parent) {
    if (parent.kind !== "ASTEROID" || (parent.splitTier || 0) <= 0) return;

    const childTier = parent.splitTier - 1;
    const childRadius =
      childTier === 1 ? 16 + Math.random() * 3.5 : 10 + Math.random() * 3;
    const childHp = Math.max(18, Math.round(parent.maxHp * 0.55));
    const baseAngle = Math.atan2(parent.vy, parent.vx);
    const parentSpeed = Math.hypot(parent.vx, parent.vy) || 55;

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const spreadAngle = baseAngle + side * (0.52 + Math.random() * 0.32);
      const childSpeed = parentSpeed * (1.16 + Math.random() * 0.14);

      const perpAngle = baseAngle + (side * Math.PI) / 2;
      const offsetDist = childRadius * 0.65;

      this.entities.push({
        id: this.nextId++,
        kind: "ASTEROID",
        label: childTier === 1 ? "Chunk" : "Shard",
        points: Math.max(6, Math.round(parent.points * 0.65)),
        credits: Math.max(4, Math.round(parent.credits * 0.65)),
        hp: childHp,
        maxHp: childHp,
        radius: childRadius,
        damage: Math.max(6, Math.round(parent.damage * 0.65)),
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
        shapeOffsets: this._generateAsteroidShape(childTier === 1 ? 7 : 6),
        dead: false,
      });
    }
  }

  _splitMirvCarrier(parent) {
    if (parent.kind !== "MIRV_CARRIER") return;

    const diff = this.getDifficulty();
    const count = this.round >= 6 || diff.level >= 15 ? 3 : 2;
    const baseAngle = Math.atan2(parent.vy, parent.vx);

    this.shockwaves.push({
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
        ENTITY_TYPES.DART.speed *
        (1 + (this.round - 1) * 0.04) *
        diff.speedMult;

      this.entities.push({
        id: this.nextId++,
        kind: "DART",
        label: "Micro-Dart",
        points: ENTITY_TYPES.DART.points,
        credits: ENTITY_TYPES.DART.credits,
        hp: Math.max(
          8,
          Math.round(
            ENTITY_TYPES.DART.baseHp *
              (1 + (this.round - 1) * 0.1) *
              diff.hpMult
          )
        ),
        maxHp: Math.max(
          8,
          Math.round(
            ENTITY_TYPES.DART.baseHp *
              (1 + (this.round - 1) * 0.1) *
              diff.hpMult
          )
        ),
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
        dead: false,
      });
    }
  }

  _spawnBossDreadnought() {
    this.bossSpawned = true;
    const diff = this.getDifficulty();
    const cx = this.width / 2;
    const cy = this.height / 2;
    const spawnAngle = -Math.PI / 2 + (Math.random() - 0.5) * 1.2;
    const spawnDist = Math.hypot(cx, cy) + 42;
    const sx = cx + Math.cos(spawnAngle) * spawnDist;
    const sy = cy + Math.sin(spawnAngle) * spawnDist;

    const bossTier = Math.max(1, Math.floor(this.round / 5));
    const maxHp = Math.round(
      ENTITY_TYPES.DREADNOUGHT.baseHp *
        (1 + (bossTier - 1) * 0.75) *
        diff.hpMult
    );
    const speed =
      (ENTITY_TYPES.DREADNOUGHT.speed + bossTier * 8) * diff.speedMult;
    const aimCenter = Math.atan2(cy - sy, cx - sx);

    this.screenShake = 14;
    this._spawnFloatingText(cx, cy - 65, "WARNING: DREADNOUGHT", "#fb923c");

    this.entities.push({
      id: this.nextId++,
      kind: "DREADNOUGHT",
      label: "DREADNOUGHT",
      points: ENTITY_TYPES.DREADNOUGHT.points * bossTier,
      credits: ENTITY_TYPES.DREADNOUGHT.credits * bossTier,
      hp: maxHp,
      maxHp,
      radius: ENTITY_TYPES.DREADNOUGHT.radius,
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
      dead: false,
    });
  }

  _damageShip(amount, angle) {
    if (this.gameOver || this.roundComplete) return;
    this.shield = Math.max(0, this.shield - amount);
    this.hitFlash = 1;
    this.hitAngle = angle;
    this.screenShake = Math.min(16, 6 + amount * 0.25);
    this.combo = 1.0;
    this.comboTimer = 0;

    if (this.shield <= 0) {
      this.gameOver = true;
      this.destroyTimer = 0;
      const cx = this.width / 2;
      const cy = this.height / 2;
      this.audio?.playExplosion(true);
      this._spawnParticles(cx, cy, "#f43f5e", 42);
      this._spawnParticles(cx, cy, "#fbbf24", 28);
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 12,
        maxRadius: Math.min(this.width, this.height) * 0.45,
        alpha: 1,
        color: "#f43f5e",
      });
      if (this.onGameOver) this.onGameOver(this.getPostMortem());
    }
  }

  _generateAsteroidShape(vertexCount = 8) {
    const offsets = [];
    for (let i = 0; i < vertexCount; i++) {
      offsets.push(0.72 + Math.random() * 0.42);
    }
    return offsets;
  }

  _spawnEntity(spawnAngle) {
    const diff = this.getDifficulty();
    const cx = this.width / 2;
    const cy = this.height / 2;
    const spawnDist = Math.hypot(cx, cy) + 34;
    const sx = cx + Math.cos(spawnAngle) * spawnDist;
    const sy = cy + Math.sin(spawnAngle) * spawnDist;

    const template = this._pickTemplateForRound();
    const mutSpeedMult = this.mutator?.id === "METEOR_STORM" ? 1.18 : 1.0;
    const speedCap = diff.level > 12 ? 3.2 : 2.1;
    const speedScale = Math.min(
      speedCap,
      (1 + (this.round - 1) * 0.065) * mutSpeedMult * diff.speedMult
    );
    const hpScale =
      (1 + (this.round - 1) * 0.18 + Math.pow(this.round - 1, 1.3) * 0.05) *
      diff.hpMult;

    let splitTier = 0;
    let radius = template.radius;
    let hpMult = 1.0;
    let speedTierMult = 1.0;
    let rewardMult = 1.0;

    if (template.kind === "ASTEROID") {
      const roll = Math.random();
      if (roll < 0.34) {
        splitTier = 2;
        radius = 26 + Math.random() * 6;
        hpMult = 2.1;
        speedTierMult = 0.78;
        rewardMult = 1.6;
      } else if (roll < 0.72) {
        splitTier = 1;
        radius = 17 + Math.random() * 4;
        hpMult = 1.25;
        speedTierMult = 0.98;
        rewardMult = 1.15;
      } else {
        splitTier = 0;
        radius = 10 + Math.random() * 3.5;
        hpMult = 0.75;
        speedTierMult = 1.22;
        rewardMult = 0.85;
      }
    }

    const maxSpeed = template.speed * speedScale * speedTierMult;

    let vx;
    let vy;
    if (template.kind === "SALVAGE") {
      const chordOffset = (Math.random() < 0.5 ? 1 : -1) * (Math.PI * 0.24);
      const travelAngle = spawnAngle + Math.PI + chordOffset;
      vx = Math.cos(travelAngle) * maxSpeed;
      vy = Math.sin(travelAngle) * maxSpeed;
    } else {
      const jitter = (Math.random() - 0.5) * 0.14;
      const aimCenter = Math.atan2(cy - sy, cx - sx) + jitter;
      vx = Math.cos(aimCenter) * maxSpeed;
      vy = Math.sin(aimCenter) * maxSpeed;
    }

    const scaledHp = Math.max(
      8,
      Math.round(template.baseHp * hpScale * hpMult)
    );

    this.entities.push({
      id: this.nextId++,
      kind: template.kind,
      label: template.label,
      points: Math.round(template.points * rewardMult),
      credits: Math.round(template.credits * rewardMult),
      hp: scaledHp,
      maxHp: scaledHp,
      radius,
      damage:
        template.kind === "ASTEROID"
          ? Math.round(template.damage * (0.75 + splitTier * 0.3))
          : template.damage,
      color: template.color,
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
      shapeOffsets:
        template.kind === "ASTEROID" ? this._generateAsteroidShape(8) : null,
      dead: false,
    });
  }

  _pickTemplateForRound() {
    const r = Math.random();
    const mut = this.mutator?.id;

    if (this.round >= 3 && r < 0.065) return ENTITY_TYPES.MIRV_CARRIER;

    if (mut === "SALVAGE_RUSH" && r < 0.26) return ENTITY_TYPES.SALVAGE;
    if (r < 0.12) return ENTITY_TYPES.SALVAGE;

    if (mut === "MINEFIELD" && r < 0.38) return ENTITY_TYPES.MINE;
    if (this.round >= 2 && r < 0.25) return ENTITY_TYPES.MINE;

    if (mut === "PIRATE_SURGE" && r < 0.5) return ENTITY_TYPES.PIRATE;
    if (this.round >= 2 && r < 0.4) return ENTITY_TYPES.PIRATE;

    if (mut === "METEOR_STORM" && r < 0.78) return ENTITY_TYPES.COMET;
    if (r < 0.64) return ENTITY_TYPES.COMET;

    return ENTITY_TYPES.ASTEROID;
  }

  _spawnParticles(x, y, color, count) {
    if (this.particles.length > 260) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 180;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 1.5 + Math.random() * 2.5,
        color,
      });
    }
  }

  _spawnFloatingText(x, y, text, color) {
    if (this.floatingTexts.length > 14) this.floatingTexts.shift();
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.9,
    });
  }

  _updateEffects(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.95;
      p.vy *= 0.95;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 26 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);

    for (const sw of this.shockwaves) {
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 8);
      sw.alpha -= dt * 2.1;
    }
    this.shockwaves = this.shockwaves.filter((sw) => sw.alpha > 0);

    for (const arc of this.teslaArcs) {
      arc.life -= dt;
    }
    this.teslaArcs = this.teslaArcs.filter((arc) => arc.life > 0);

    for (const ent of this.entities) {
      if (ent.flash > 0) ent.flash = Math.max(0, ent.flash - dt * 6);
    }
  }

  getSensorSnapshot() {
    const edgePad = 10;
    const visibleThreats = this.entities.filter(
      (e) =>
        !e.dead &&
        e.x >= -edgePad &&
        e.x <= this.width + edgePad &&
        e.y >= -edgePad &&
        e.y <= this.height + edgePad
    );

    const inboundMap = new Map();
    for (const m of this.missiles) {
      if (m.dead || !m.targetId) continue;
      const prev = inboundMap.get(m.targetId) || { count: 0, damage: 0 };
      prev.count += 1;
      prev.damage += m.damage;
      inboundMap.set(m.targetId, prev);
    }

    return Object.freeze({
      width: this.width,
      height: this.height,
      cx: this.width / 2,
      cy: this.height / 2,
      arenaRadius: Math.min(this.width, this.height) * 0.5,
      turretAngle: this.turretAngle,
      bulletSpeed: this.getBulletSpeed(),
      shieldRatio: this.shield / Math.max(1, this.getMaxShield()),
      empReady: this.empCooldown <= 0,
      gameOver: this.gameOver,
      threats: Object.freeze(
        visibleThreats.map((e) => {
          const inbound = inboundMap.get(e.id) || { count: 0, damage: 0 };
          return Object.freeze({
            id: e.id,
            kind: e.kind,
            label: e.label,
            points: e.points,
            x: e.x,
            y: e.y,
            vx: e.vx,
            vy: e.vy,
            radius: e.radius,
            hp: e.hp,
            inboundMissiles: inbound.count,
            inboundMissileDamage: inbound.damage,
          });
        })
      ),
    });
  }

  getHudState() {
    const roundPct = Math.min(
      100,
      Math.round((this.roundKills / Math.max(1, this.roundKillTarget)) * 100)
    );
    const gunLabels = ["ALT-1", "TWIN-2", "QUAD-4", "PENTA-5"];
    const patriotSalvo = this.getPatriotSalvoSize();
    return {
      score: this.score,
      credits: this.credits,
      combo: this.combo,
      shield: Math.round(this.shield),
      maxShield: this.getMaxShield(),
      round: this.round,
      roundKills: Math.min(this.roundKillTarget, Math.floor(this.roundKills)),
      roundKillTarget: this.roundKillTarget,
      roundPct,
      mutator: this.mutator,
      pendingCores: this.getPendingQuantumCores(),
      killsByKind: { ...this.lifetimeKillsByKind },
      empReady: this.empCooldown <= 0,
      empCooldown: Math.max(0, +this.empCooldown.toFixed(1)),
      gameOver: this.gameOver,
      roundComplete: this.roundComplete,
      upgrades: {
        fireRate: {
          level: this.upgrades.fireRate,
          maxLevel: this.getMaxLevel("fireRate"),
          maxed: this.isMaxed("fireRate"),
          cost: this.getUpgradeCost("fireRate"),
          stat: `${this.getFireRate().toFixed(1)}/s`,
        },
        damage: {
          level: this.upgrades.damage,
          maxLevel: this.getMaxLevel("damage"),
          maxed: this.isMaxed("damage"),
          cost: this.getUpgradeCost("damage"),
          stat: `${this.getDamage()} DMG`,
        },
        turnSpeed: {
          level: this.upgrades.turnSpeed,
          maxLevel: this.getMaxLevel("turnSpeed"),
          maxed: this.isMaxed("turnSpeed"),
          cost: this.getUpgradeCost("turnSpeed"),
          stat: `${this.getTurnSpeed().toFixed(1)} r/s`,
        },
        shield: {
          level: this.upgrades.shield,
          maxLevel: this.getMaxLevel("shield"),
          maxed: this.isMaxed("shield"),
          cost: this.getUpgradeCost("shield"),
          stat: `${this.getMaxShield()} MAX`,
        },
        multiGun: {
          level: this.upgrades.multiGun,
          maxLevel: this.getMaxLevel("multiGun"),
          maxed: this.isMaxed("multiGun"),
          cost: this.getUpgradeCost("multiGun"),
          stat: gunLabels[this.upgrades.multiGun],
        },
        missiles: {
          level: this.upgrades.missiles,
          maxLevel: this.getMaxLevel("missiles"),
          maxed: this.isMaxed("missiles"),
          cost: this.getUpgradeCost("missiles"),
          stat:
            this.upgrades.missiles === 0
              ? "OFFLINE"
              : `${
                  Math.min(this.upgrades.missiles, 4) +
                  (this.meta?.quantumTech?.auxMissiles || 0)
                } PODS`,
        },
        tesla: {
          level: this.upgrades.tesla,
          maxLevel: this.getMaxLevel("tesla"),
          maxed: this.isMaxed("tesla"),
          cost: this.getUpgradeCost("tesla"),
          stat:
            this.upgrades.tesla === 0
              ? "OFFLINE"
              : `${this.upgrades.tesla}x ARC`,
        },
        patriot: {
          level: this.upgrades.patriot || 0,
          maxLevel: this.getMaxLevel("patriot"),
          maxed: this.isMaxed("patriot"),
          cost: this.getUpgradeCost("patriot"),
          stat:
            (this.upgrades.patriot || 0) === 0
              ? "OFFLINE"
              : `${patriotSalvo} INT`,
        },
      },
    };
  }

  getPostMortem() {
    const accuracy =
      this.stats.shotsFired > 0
        ? Math.round((this.stats.shotsHit / this.stats.shotsFired) * 100)
        : 0;
    const triageRatio =
      this.stats.kills > 0
        ? Math.round((this.stats.highValueKills / this.stats.kills) * 100)
        : 0;
    return {
      score: this.score,
      round: this.round,
      kills: this.stats.kills,
      highValueKills: this.stats.highValueKills,
      triageRatio,
      accuracy,
      creditsEarned: this.stats.creditsEarned,
      pendingCores: this.getPendingQuantumCores(),
    };
  }
}
