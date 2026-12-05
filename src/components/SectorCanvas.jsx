import { useEffect, useRef } from "react";

export function SectorCanvas({ simRef, aiRef, aiEnabled, lockedTarget }) {
  const canvasRef = useRef(null);
  const manualStateRef = useRef({
    pointerActive: false,
    pointerAngle: -Math.PI / 2,
    keys: new Set(),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const syncSize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      simRef.current?.setBounds(rect.width, rect.height);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas.parentElement);

    const updatePointerAngle = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      manualStateRef.current.pointerAngle = Math.atan2(
        clientY - rect.top - cy,
        clientX - rect.left - cx
      );
    };

    const onPointerDown = (e) => {
      manualStateRef.current.pointerActive = true;
      updatePointerAngle(e.clientX, e.clientY);
    };
    const onPointerMove = (e) => {
      if (manualStateRef.current.pointerActive) {
        updatePointerAngle(e.clientX, e.clientY);
      }
    };
    const onPointerUp = () => {
      manualStateRef.current.pointerActive = false;
    };

    const onKeyDown = (e) => {
      manualStateRef.current.keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e) => {
      manualStateRef.current.keys.delete(e.key.toLowerCase());
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let animId;
    let lastTime = performance.now();

    const loop = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const sim = simRef.current;
      const ai = aiRef.current;

      if (sim) {
        let cmd;
        if (aiEnabled && ai) {
          const snapshot = sim.getSensorSnapshot();
          cmd = ai.think(snapshot, dt);
        } else {
          const m = manualStateRef.current;
          let angle = m.pointerActive ? m.pointerAngle : sim.turretAngle;
          const turnStep = sim.getTurnSpeed() * dt;
          if (m.keys.has("arrowleft") || m.keys.has("a")) angle -= turnStep;
          if (m.keys.has("arrowright") || m.keys.has("d")) angle += turnStep;

          cmd = {
            aimAngle: angle,
            fire:
              m.pointerActive ||
              m.keys.has(" ") ||
              m.keys.has("arrowup") ||
              m.keys.has("w"),
            triggerEmp: m.keys.has("e"),
          };
        }

        sim.applyCommand(cmd, dt);
        sim.step(dt);
        renderFrame(ctx, sim, now);
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [simRef, aiRef, aiEnabled]);

  const renderFrame = (ctx, sim, now) => {
    const w = sim.width;
    const h = sim.height;
    const cx = w / 2;
    const cy = h / 2;
    // Circumscribed radius reaches all four screen corners on any aspect ratio
    const fullR = Math.hypot(cx, cy);
    // Keep inner rings spaced harmoniously relative to the shorter dimension
    const baseRing = Math.min(cx, cy) * 0.62;

    ctx.save();
    if (sim.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * sim.screenShake;
      const sy = (Math.random() - 0.5) * sim.screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Deep-space backdrop
    ctx.fillStyle = "#050811";
    ctx.fillRect(0, 0, w, h);

    // 2. Full-bleed concentric radar range rings & edge-to-edge crosshairs
    ctx.strokeStyle = "rgba(56, 189, 248, 0.11)";
    ctx.lineWidth = 1;
    for (let r = baseRing * 0.55; r < fullR; r += baseRing * 0.4) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    // Full-screen rotating radar sweep cone
    const sweepAngle = (now * 0.0011) % (Math.PI * 2);
    const sweepGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, fullR);
    sweepGrad.addColorStop(0, "rgba(34, 211, 238, 0.09)");
    sweepGrad.addColorStop(0.65, "rgba(34, 211, 238, 0.04)");
    sweepGrad.addColorStop(1, "rgba(34, 211, 238, 0.0)");
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, fullR, sweepAngle - 0.35, sweepAngle);
    ctx.closePath();
    ctx.fill();

    // Shockwaves
    for (const sw of sim.shockwaves) {
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Player railgun bolts
    for (const b of sim.projectiles) {
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025);
      ctx.stroke();
      ctx.restore();
    }

    // Heat-Seeking Missiles
    for (const m of sim.missiles) {
      const ang = Math.atan2(m.vy, m.vx);
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(ang);
      ctx.fillStyle = "#f59e0b";
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -3.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-5, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Render Patriot Anti-Ballistic Interceptors
    for (const pm of sim.patriotMissiles || []) {
      const ang = Math.atan2(pm.vy, pm.vx);
      ctx.save();
      ctx.translate(pm.x, pm.y);
      ctx.rotate(ang);
      ctx.fillStyle = "#e0f2fe";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -2.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-5, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Point-Defense Tesla Lightning Arcs
    for (const arc of sim.teslaArcs) {
      ctx.save();
      ctx.strokeStyle = "#a5f3fc";
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      const midX = (arc.x1 + arc.x2) / 2 + (Math.random() - 0.5) * 22;
      const midY = (arc.y1 + arc.y2) / 2 + (Math.random() - 0.5) * 22;
      ctx.lineTo(midX, midY);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Enemy plasma bolts
    for (const eb of sim.enemyBolts) {
      ctx.save();
      ctx.fillStyle = "#fb7185";
      ctx.shadowColor = "#f43f5e";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Entities
    const activeLockId = lockedTarget?.id;
    for (const ent of sim.entities) {
      ctx.save();
      ctx.translate(ent.x, ent.y);

      // Primary Railgun Target Lock Reticle (Cyan Square)
      if (ent.id === activeLockId) {
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 1.5;
        const r = ent.radius + 7;
        ctx.strokeRect(-r, -r, r * 2, r * 2);
      }

      // Inbound Heat-Seeking Missile Lock-On Frame (Rotating Amber Diamond)
      const inboundCount = sim.missiles.filter(
        (m) => !m.dead && m.targetId === ent.id
      ).length;
      if (inboundCount > 0) {
        ctx.save();
        const pulse = 1 + Math.sin(now * 0.014) * 0.08;
        const lockRadius = (ent.radius + 10) * pulse;
        ctx.rotate(now * 0.0025);
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 3]);
        ctx.strokeRect(
          -lockRadius,
          -lockRadius,
          lockRadius * 2,
          lockRadius * 2
        );
        ctx.restore();

        ctx.font = "700 9px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#fbbf24";
        ctx.textAlign = "center";
        ctx.fillText(
          inboundCount > 1 ? `LOCK x${inboundCount}` : "LOCK",
          0,
          ent.radius + 17
        );
      }

      // Rotate into entity orientation
      if (
        ent.kind === "COMET" ||
        ent.kind === "DART" ||
        ent.kind === "DREADNOUGHT"
      ) {
        ctx.rotate(ent.rot);
      } else {
        ctx.rotate(ent.rot);
      }

      ctx.strokeStyle = ent.flash > 0.2 ? "#ffffff" : ent.color;
      ctx.fillStyle =
        ent.flash > 0.2 ? "rgba(255,255,255,0.45)" : `${ent.color}26`;
      ctx.lineWidth = ent.kind === "DREADNOUGHT" ? 2.5 : 2;

      ctx.beginPath();
      if (ent.kind === "ASTEROID") {
        const offsets = ent.shapeOffsets || [1, 0.8, 1, 0.8, 1, 0.8, 1];
        const count = offsets.length;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const r = ent.radius * offsets[i];
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
      } else if (ent.kind === "COMET") {
        ctx.moveTo(ent.radius + 4, 0);
        ctx.lineTo(-ent.radius, -ent.radius * 0.75);
        ctx.lineTo(-ent.radius * 0.45, 0);
        ctx.lineTo(-ent.radius, ent.radius * 0.75);
        ctx.closePath();
      } else if (ent.kind === "MINE") {
        ctx.arc(0, 0, ent.radius * 0.72, 0, Math.PI * 2);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.moveTo(
            Math.cos(a) * ent.radius * 0.72,
            Math.sin(a) * ent.radius * 0.72
          );
          ctx.lineTo(
            Math.cos(a) * (ent.radius + 4),
            Math.sin(a) * (ent.radius + 4)
          );
        }
      } else if (ent.kind === "PIRATE") {
        ctx.moveTo(ent.radius + 3, 0);
        ctx.lineTo(-ent.radius * 0.85, -ent.radius * 0.9);
        ctx.lineTo(-ent.radius * 0.45, 0);
        ctx.lineTo(-ent.radius * 0.85, ent.radius * 0.9);
        ctx.closePath();
      } else if (ent.kind === "MIRV_CARRIER") {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const r = i % 2 === 0 ? ent.radius + 3 : ent.radius * 0.82;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
      } else if (ent.kind === "DART") {
        ctx.moveTo(ent.radius + 5, 0);
        ctx.lineTo(-ent.radius - 2, -ent.radius * 0.55);
        ctx.lineTo(-ent.radius * 0.4, 0);
        ctx.lineTo(-ent.radius - 2, ent.radius * 0.55);
        ctx.closePath();
      } else if (ent.kind === "DREADNOUGHT") {
        ctx.moveTo(ent.radius + 6, 0);
        ctx.lineTo(10, -ent.radius * 0.95);
        ctx.lineTo(-ent.radius * 0.85, -ent.radius * 0.75);
        ctx.lineTo(-ent.radius * 0.55, -10);
        ctx.lineTo(-ent.radius, 0);
        ctx.lineTo(-ent.radius * 0.55, 10);
        ctx.lineTo(-ent.radius * 0.85, ent.radius * 0.75);
        ctx.lineTo(10, ent.radius * 0.95);
        ctx.closePath();
      } else {
        // Salvage Pod
        ctx.rect(
          -ent.radius * 0.8,
          -ent.radius * 0.55,
          ent.radius * 1.6,
          ent.radius * 1.1
        );
      }

      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Boss Hull Integrity Bar
      if (ent.kind === "DREADNOUGHT") {
        const hpPct = Math.max(0, ent.hp / Math.max(1, ent.maxHp));
        const barW = 58;
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(ent.x - barW / 2, ent.y - ent.radius - 22, barW, 5);
        ctx.fillStyle = "#fb923c";
        ctx.fillRect(
          ent.x - barW / 2,
          ent.y - ent.radius - 22,
          barW * hpPct,
          5
        );
      }
    }

    // Particles
    for (const p of sim.particles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    }

    // Center Armored Ship & Shield Ring
    if (!sim.gameOver) {
      const shieldRatio = Math.max(
        0,
        sim.shield / Math.max(1, sim.getMaxShield())
      );
      const shieldColor =
        shieldRatio > 0.5
          ? "#22d3ee"
          : shieldRatio > 0.25
          ? "#fbbf24"
          : "#f43f5e";

      // Shield arc
      ctx.save();
      ctx.strokeStyle = shieldColor;
      ctx.shadowColor = shieldColor;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        28,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * shieldRatio
      );
      ctx.stroke();
      ctx.restore();

      // Rotating Ship Hull & Weapon Hardpoints
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(sim.turretAngle);

      // Engine thruster glow
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(-13, -5);
      ctx.lineTo(-20 - Math.random() * 4, 0);
      ctx.lineTo(-13, 5);
      ctx.closePath();
      ctx.fill();

      // Twin Main Railgun Barrels
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.6;
      ctx.fillRect(8, -9, 18, 4);
      ctx.strokeRect(8, -9, 18, 4);
      ctx.fillRect(8, 5, 18, 4);
      ctx.strokeRect(8, 5, 18, 4);

      // Outboard Wingtip Pods (unlocked at Multi-Gun LV 2+)
      if (sim.upgrades.multiGun >= 2) {
        ctx.strokeStyle = "#34d399";
        ctx.fillRect(2, -17.5, 14, 3.5);
        ctx.strokeRect(2, -17.5, 14, 3.5);
        ctx.fillRect(2, 14, 14, 3.5);
        ctx.strokeRect(2, 14, 14, 3.5);
      }

      // Centerline Heavy Lance (unlocked at Multi-Gun LV 3)
      if (sim.upgrades.multiGun >= 3) {
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(14, -1.8, 16, 3.6);
      }

      // Armored Delta Ship Hull
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-8, -14);
      ctx.lineTo(-13, -8);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-13, 8);
      ctx.lineTo(-8, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cockpit Canopy
      ctx.fillStyle = "#22d3ee";
      ctx.beginPath();
      ctx.ellipse(2, 0, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Floating combat text
    for (const ft of sim.floatingTexts) {
      ctx.save();
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = ft.color;
      ctx.globalAlpha = Math.min(1, ft.life * 1.4);
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Directional hit flash vignette
    if (sim.hitFlash > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${sim.hitFlash * 0.65})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.restore();
  };

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-0 block h-full w-full touch-none select-none cursor-crosshair"
    />
  );
}
