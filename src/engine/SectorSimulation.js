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
};

const MAX_LEVELS = {
  fireRate: 12,
  damage: 15,
  turnSpeed: 10,
  shield: 12,
  multiGun: 3,
  missiles: 5,
  tesla: 4,
};

export class SectorSimulation {
  constructor(audio) {
    this.audio = audio;
    this.width = 800;
    this.height = 800;
    this.nextId = 1;
    this.reset();
  }

  setBounds(width, height) {
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
  }

  reset() {
    this.score = 0;
    this.credits = 0;
    this.combo = 1.0;
    this.comboTimer = 0;
    this.wave = 1;
    this.waveQuota = 12;
    this.waveSpawned = 0;
    this.waveResolved = 0;
    this.spawnTimer = 0.6;

    this.turretAngle = -Math.PI / 2;
    this.barrelToggle = 1;
    this.fireCooldown = 0;
    this.missileCooldown = 2.0;
    this.teslaCooldown = 1.4;
    this.empCooldown = 0;
    this.empMaxCooldown = 14;
    this.hitFlash = 0;
    this.hitAngle = 0;
    this.screenShake = 0;
    this.gameOver = false;
    this.destroyTimer = 0;

    this.upgrades = {
      fireRate: 0,
      damage: 0,
      turnSpeed: 0,
      shield: 0,
      multiGun: 0, // 0=Alternating, 1=Twin Sync, 2=Quad Wing, 3=Penta Heavy
      missiles: 0, // 0=Off, 1..5=Homing Salvo pods
      tesla: 0, // 0=Off, 1..4=Close-in point-defense arc
    };

    this.shield = this.getMaxShield();
    this.entities = [];
    this.projectiles = [];
    this.missiles = [];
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
    };

    this.onWaveUp = null;
    this.onGameOver = null;
  }

  getFireRate() {
    const lvl = this.upgrades.fireRate;
    return 4.5 + 10.5 * (1 - Math.exp(-0.14 * lvl));
  }

  getDamage() {
    const lvl = this.upgrades.damage;
    return Math.round(25 + lvl * 14 + lvl * lvl * 0.75);
  }

  getTurnSpeed() {
    const lvl = this.upgrades.turnSpeed;
    return 4.8 + lvl * 1.45;
  }

  getMaxShield() {
    const lvl = this.upgrades.shield;
    return 100 + lvl * 35;
  }

  getBulletSpeed() {
    return 620 + this.upgrades.damage * 14;
  }

  isMaxed(key) {
    return (this.upgrades[key] || 0) >= (MAX_LEVELS[key] || 99);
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
    }[key];
    const mult =
      key === "multiGun" || key === "missiles" || key === "tesla" ? 1.85 : 1.42;
    const lvl = this.upgrades[key] || 0;
    return Math.round(base * Math.pow(mult, lvl));
  }

  buyUpgrade(key) {
    if (this.gameOver || !(key in this.upgrades) || this.isMaxed(key))
      return false;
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
    if (this.gameOver) return;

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
      // Alternating single railgun
      this._spawnSingleProjectile(26, 7 * this.barrelToggle, 0, 1.0);
      this.barrelToggle *= -1;
    } else if (gunTier === 1) {
      // Twin-Linked Sync: both main barrels fire simultaneously
      this._spawnSingleProjectile(26, -7, 0, 0.85);
      this._spawnSingleProjectile(26, 7, 0, 0.85);
    } else if (gunTier === 2) {
      // Quad Wing Pods: twin main + 2 outboard wingtip blasters
      this._spawnSingleProjectile(26, -7, 0, 0.8);
      this._spawnSingleProjectile(26, 7, 0, 0.8);
      this._spawnSingleProjectile(16, -15, -0.045, 0.65);
      this._spawnSingleProjectile(16, 15, 0.045, 0.65);
    } else {
      // Penta Heavy Array: center lance + twin main + outboard pods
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

    const liveTargets = this.entities.filter((e) => !e.dead);
    if (!liveTargets.length) return;

    // Sort targets by triage priority so missiles hunt high-value/urgent targets
    const cx = this.width / 2;
    const cy = this.height / 2;
    const ranked = [...liveTargets].sort((a, b) => {
      const scoreA = a.points * 3 - Math.hypot(a.x - cx, a.y - cy) * 0.35;
      const scoreB = b.points * 3 - Math.hypot(b.x - cx, b.y - cy) * 0.35;
      return scoreB - scoreA;
    });

    const salvoCount = Math.min(lvl, 4);
    for (let i = 0; i < salvoCount; i++) {
      const target = ranked[i % ranked.length];
      const side = i % 2 === 0 ? -1 : 1;
      const launchAngle = this.turretAngle + side * (0.65 + i * 0.18);
      const speed = 180;

      this.missiles.push({
        id: this.nextId++,
        x: cx + Math.cos(launchAngle) * 18,
        y: cy + Math.sin(launchAngle) * 18,
        vx: Math.cos(launchAngle) * speed,
        vy: Math.sin(launchAngle) * speed,
        maxSpeed: 410 + lvl * 25,
        turnRate: 6.5 + lvl * 0.8,
        damage: Math.round(55 + lvl * 28 + this.upgrades.damage * 8),
        splashRadius: 58 + lvl * 8,
        targetId: target.id,
        life: 3.4,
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

    // Chain up to `lvl` nearby threats
    const maxTargets = Math.min(lvl, candidates.length);
    let prevX = cx;
    let prevY = cy;

    for (let i = 0; i < maxTargets; i++) {
      const target = candidates[i].ent;
      if (target.dead) continue;

      const arcDmg = Math.round(28 + lvl * 18);
      target.hp -= arcDmg;
      target.flash = 1;
      // Micro-slow effect from electrostatic discharge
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

    for (const ent of this.entities) {
      if (ent.dead) continue;
      const dx = ent.x - cx;
      const dy = ent.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= blastRadius) {
        if (ent.kind === "ASTEROID") {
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

    if (this.gameOver) {
      this.destroyTimer += clampedDt;
      return;
    }

    // Autonomous Heat-Seeking Missile Pod Timer
    if (this.upgrades.missiles > 0) {
      this.missileCooldown -= clampedDt;
      if (this.missileCooldown <= 0 && this.entities.length > 0) {
        this._launchMissileSalvo();
        this.missileCooldown = Math.max(
          1.25,
          3.1 - this.upgrades.missiles * 0.35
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

    // Spawning wave clusters
    if (this.waveSpawned < this.waveQuota) {
      this.spawnTimer -= clampedDt;
      if (this.spawnTimer <= 0) {
        const clusterSize =
          this.wave >= 4 && Math.random() < 0.35
            ? Math.min(3, this.waveQuota - this.waveSpawned)
            : 1;
        const baseAngle = Math.random() * Math.PI * 2;
        for (let i = 0; i < clusterSize; i++) {
          this._spawnEntity(baseAngle + (i - (clusterSize - 1) / 2) * 0.28);
        }
        const interval = Math.max(0.42, 1.45 - this.wave * 0.09);
        this.spawnTimer = interval;
      }
    } else if (
      this.waveResolved >= this.waveQuota &&
      this.entities.length === 0
    ) {
      this._advanceWave();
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

      // Find locked target or re-acquire nearest live target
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
        // Predictive lead for homing missile
        const dist = Math.hypot(target.x - m.x, target.y - m.y);
        const leadTime = Math.min(0.6, dist / m.maxSpeed);
        const aimX = target.x + target.vx * leadTime;
        const aimY = target.y + target.vy * leadTime;
        const desiredAngle = Math.atan2(aimY - m.y, aimX - m.x);

        let diff = desiredAngle - currentAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = m.turnRate * clampedDt;
        currentAngle +=
          Math.abs(diff) <= maxTurn ? diff : Math.sign(diff) * maxTurn;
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
      ent.rot += ent.rotSpeed * clampedDt;

      if (ent.kind === "PIRATE") {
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

        ent.fireTimer -= clampedDt;
        if (
          ent.fireTimer <= 0 &&
          dist < Math.min(this.width, this.height) * 0.46
        ) {
          ent.fireTimer = Math.max(1.3, 2.7 - this.wave * 0.1);
          const boltSpeed = 165 + this.wave * 6;
          this.enemyBolts.push({
            id: this.nextId++,
            x: ent.x,
            y: ent.y,
            vx: (dx / dist) * boltSpeed,
            vy: (dy / dist) * boltSpeed,
            damage: Math.round(12 + this.wave * 1.5),
            dead: false,
          });
        }
      }

      ent.x += ent.vx * clampedDt;
      ent.y += ent.vy * clampedDt;

      if (ent.kind === "SALVAGE") {
        const margin = 70;
        if (
          ent.age > 2.5 &&
          (ent.x < -margin ||
            ent.x > this.width + margin ||
            ent.y < -margin ||
            ent.y > this.height + margin)
        ) {
          ent.dead = true;
          this.waveResolved += 1;
          continue;
        }
      }

      ent.age += clampedDt;

      const distToCenter = Math.hypot(ent.x - cx, ent.y - cy);
      if (distToCenter < ent.radius + 20) {
        ent.dead = true;
        this.waveResolved += 1;
        if (ent.kind !== "SALVAGE") {
          const waveDmgScale = 1 + (this.wave - 1) * 0.1;
          this._damageShip(
            Math.round(ent.damage * waveDmgScale),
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
        if (ent.dead) continue;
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
        if (ent.dead) continue;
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

          // Splash damage to all entities inside blast radius
          for (const other of this.entities) {
            if (other.dead) continue;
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
    this.enemyBolts = this.enemyBolts.filter((eb) => !eb.dead);
    this.entities = this.entities.filter((e) => !e.dead);
  }

  _killEntity(ent, awardPoints) {
    if (ent.dead) return;
    ent.dead = true;
    this.waveResolved += 1;

    this._spawnParticles(
      ent.x,
      ent.y,
      ent.color,
      ent.kind === "ASTEROID" ? 10 : 18
    );
    this.audio?.playExplosion(ent.kind === "MINE" || ent.kind === "PIRATE");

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
      if (ent.points >= 50) {
        this.stats.highValueKills += 1;
        this.combo = Math.min(5.0, +(this.combo + 0.25).toFixed(2));
        this.comboTimer = 4.2;
      } else {
        this.comboTimer = Math.max(this.comboTimer, 2.2);
      }

      const pts = Math.round(ent.points * this.combo);
      const cr = Math.round(ent.credits * (1 + (this.wave - 1) * 0.08));
      this.score += pts;
      this.credits += cr;
      this.stats.creditsEarned += cr;

      if (ent.kind === "SALVAGE") {
        const heal = Math.round(this.getMaxShield() * 0.14);
        this.shield = Math.min(this.getMaxShield(), this.shield + heal);
        this._spawnFloatingText(
          ent.x,
          ent.y - 14,
          `+${pts} | +${cr}CR | +${heal}SHD`,
          "#fbbf24"
        );
      } else {
        this._spawnFloatingText(ent.x, ent.y, `+${pts} (+${cr}CR)`, ent.color);
      }
    }
  }

  _damageShip(amount, angle) {
    if (this.gameOver) return;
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

  _advanceWave() {
    this.wave += 1;
    this.waveQuota = 12 + (this.wave - 1) * 5;
    this.waveSpawned = 0;
    this.waveResolved = 0;
    this.spawnTimer = 0.8;

    const waveBonus = Math.round(250 * this.wave * this.combo);
    const crBonus = 35 + this.wave * 15;
    this.score += waveBonus;
    this.credits += crBonus;
    this.stats.creditsEarned += crBonus;

    this.audio?.playLevelUp();
    if (this.onWaveUp) {
      this.onWaveUp({
        wave: this.wave,
        waveBonus,
        crBonus,
      });
    }
  }

  _spawnEntity(spawnAngle) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const spawnDist = Math.hypot(cx, cy) + 34;
    const sx = cx + Math.cos(spawnAngle) * spawnDist;
    const sy = cy + Math.sin(spawnAngle) * spawnDist;

    const template = this._pickTemplateForWave();
    const speedScale = 1 + (this.wave - 1) * 0.085;
    const hpScale = 1 + (this.wave - 1) * 0.14;
    const maxSpeed = template.speed * speedScale;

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

    this.entities.push({
      id: this.nextId++,
      kind: template.kind,
      label: template.label,
      points: template.points,
      credits: template.credits,
      hp: Math.round(template.baseHp * hpScale),
      maxHp: Math.round(template.baseHp * hpScale),
      radius: template.radius,
      damage: template.damage,
      color: template.color,
      x: sx,
      y: sy,
      vx,
      vy,
      maxSpeed,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.4,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      fireTimer: 1.5 + Math.random() * 1.4,
      age: 0,
      flash: 0,
      dead: false,
    });

    this.waveSpawned += 1;
  }

  _pickTemplateForWave() {
    const r = Math.random();
    if (r < 0.09) return ENTITY_TYPES.SALVAGE;
    if (this.wave >= 2 && r < 0.24) return ENTITY_TYPES.MINE;
    if (this.wave >= 3 && r < 0.39) return ENTITY_TYPES.PIRATE;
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
    if (this.floatingTexts.length > 28) this.floatingTexts.shift();
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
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
    return Object.freeze({
      cx: this.width / 2,
      cy: this.height / 2,
      arenaRadius: Math.min(this.width, this.height) * 0.5,
      turretAngle: this.turretAngle,
      bulletSpeed: this.getBulletSpeed(),
      shieldRatio: this.shield / Math.max(1, this.getMaxShield()),
      empReady: this.empCooldown <= 0,
      gameOver: this.gameOver,
      threats: Object.freeze(
        this.entities
          .filter((e) => !e.dead)
          .map((e) =>
            Object.freeze({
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
            })
          )
      ),
    });
  }

  getHudState() {
    const wavePct = Math.min(
      100,
      Math.round((this.waveResolved / Math.max(1, this.waveQuota)) * 100)
    );
    const gunLabels = ["ALT-1", "TWIN-2", "QUAD-4", "PENTA-5"];
    return {
      score: this.score,
      credits: this.credits,
      combo: this.combo,
      shield: Math.round(this.shield),
      maxShield: this.getMaxShield(),
      wave: this.wave,
      wavePct,
      empReady: this.empCooldown <= 0,
      empCooldown: Math.max(0, +this.empCooldown.toFixed(1)),
      gameOver: this.gameOver,
      upgrades: {
        fireRate: {
          level: this.upgrades.fireRate,
          maxed: this.isMaxed("fireRate"),
          cost: this.getUpgradeCost("fireRate"),
          stat: `${this.getFireRate().toFixed(1)}/s`,
        },
        damage: {
          level: this.upgrades.damage,
          maxed: this.isMaxed("damage"),
          cost: this.getUpgradeCost("damage"),
          stat: `${this.getDamage()} DMG`,
        },
        turnSpeed: {
          level: this.upgrades.turnSpeed,
          maxed: this.isMaxed("turnSpeed"),
          cost: this.getUpgradeCost("turnSpeed"),
          stat: `${this.getTurnSpeed().toFixed(1)} r/s`,
        },
        shield: {
          level: this.upgrades.shield,
          maxed: this.isMaxed("shield"),
          cost: this.getUpgradeCost("shield"),
          stat: `${this.getMaxShield()} MAX`,
        },
        multiGun: {
          level: this.upgrades.multiGun,
          maxed: this.isMaxed("multiGun"),
          cost: this.getUpgradeCost("multiGun"),
          stat: gunLabels[this.upgrades.multiGun],
        },
        missiles: {
          level: this.upgrades.missiles,
          maxed: this.isMaxed("missiles"),
          cost: this.getUpgradeCost("missiles"),
          stat:
            this.upgrades.missiles === 0
              ? "OFFLINE"
              : `${Math.min(this.upgrades.missiles, 4)} PODS`,
        },
        tesla: {
          level: this.upgrades.tesla,
          maxed: this.isMaxed("tesla"),
          cost: this.getUpgradeCost("tesla"),
          stat:
            this.upgrades.tesla === 0
              ? "OFFLINE"
              : `${this.upgrades.tesla}x ARC`,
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
      wave: this.wave,
      kills: this.stats.kills,
      highValueKills: this.stats.highValueKills,
      triageRatio,
      accuracy,
      creditsEarned: this.stats.creditsEarned,
    };
  }
}
