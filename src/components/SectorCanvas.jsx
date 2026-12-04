import { useEffect, useRef } from "react";

export function SectorCanvas({ simRef, aiRef, aiEnabled, lockedTarget }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ active: false, angle: -Math.PI / 2 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const sim = simRef.current;
    if (!canvas || !sim) return;

    const updateSize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      const w = Math.max(320, rect?.width || window.innerWidth);
      const h = Math.max(320, rect?.height || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      sim.setBounds(w, h);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener("resize", updateSize);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, [simRef]);

  useEffect(() => {
    let rafId;
    let lastTime = performance.now();

    const renderFrame = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      const sim = simRef.current;
      const ai = aiRef.current;
      if (!canvas || !sim || !ai) return;

      // 1. Gather command from either Decoupled AI or Manual Pointer
      let cmd;
      if (aiEnabled) {
        const snapshot = sim.getSensorSnapshot();
        cmd = ai.think(snapshot, dt);
      } else {
        cmd = {
          aimAngle: pointerRef.current.angle,
          fire: pointerRef.current.active,
          triggerEmp: false,
        };
      }

      // 2. Step physics simulation
      sim.applyCommand(cmd, dt);
      sim.step(dt);

      // 3. Draw radar arena
      const ctx = canvas.getContext("2d");
      const dpr = canvas.width / Math.max(1, sim.width);
      ctx.save();
      ctx.scale(dpr, dpr);

      if (sim.screenShake > 0) {
        const sx = (Math.random() - 0.5) * sim.screenShake;
        const sy = (Math.random() - 0.5) * sim.screenShake;
        ctx.translate(sx, sy);
      }

      const w = sim.width;
      const h = sim.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = "#050811";
      ctx.fillRect(0, 0, w, h);

      // Radar concentric rings & crosshairs
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      for (let r = 85; r < Math.max(w, h) * 0.65; r += 85) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();

      // Shockwaves
      for (const sw of sim.shockwaves) {
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Enemy plasma bolts
      for (const eb of sim.enemyBolts) {
        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.arc(eb.x, eb.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player plasma bolts
      for (const b of sim.projectiles) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.024, b.y - b.vy * 0.024);
        ctx.stroke();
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

      // Threats & salvage targets
      for (const ent of sim.entities) {
        ctx.save();
        ctx.translate(ent.x, ent.y);

        // AI target lock reticle
        if (lockedTarget && lockedTarget.id === ent.id) {
          ctx.strokeStyle = "#22d3ee";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(
            -ent.radius - 6,
            -ent.radius - 6,
            (ent.radius + 6) * 2,
            (ent.radius + 6) * 2
          );
        }

        ctx.rotate(ent.rot);
        ctx.strokeStyle = ent.flash > 0 ? "#ffffff" : ent.color;
        ctx.fillStyle = `${ent.color}22`;
        ctx.lineWidth = 2;

        ctx.beginPath();
        if (ent.kind === "ASTEROID") {
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            const r = ent.radius * (i % 2 === 0 ? 1 : 0.78);
            if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
        } else if (ent.kind === "COMET") {
          ctx.moveTo(ent.radius + 4, 0);
          ctx.lineTo(-ent.radius, -ent.radius * 0.7);
          ctx.lineTo(-ent.radius * 0.5, 0);
          ctx.lineTo(-ent.radius, ent.radius * 0.7);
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
          ctx.lineTo(-ent.radius, -ent.radius * 0.85);
          ctx.lineTo(-ent.radius * 0.4, 0);
          ctx.lineTo(-ent.radius, ent.radius * 0.85);
          ctx.closePath();
        } else {
          // Golden Salvage Pod
          ctx.rect(
            -ent.radius * 0.85,
            -ent.radius * 0.65,
            ent.radius * 1.7,
            ent.radius * 1.3
          );
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Point tag
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = ent.color;
        ctx.textAlign = "center";
        ctx.fillText(`+${ent.points}`, ent.x, ent.y - ent.radius - 8);
      }

      // Central Defense Turret
      // Central Defense Turret (Armored Twin-Railgun Defender)
      if (!sim.gameOver) {
        ctx.save();
        ctx.translate(cx, cy);

        const shieldPct = sim.shield / Math.max(1, sim.getMaxShield());
        const isCritical = shieldPct < 0.3;

        // 1. Segmented Outer Energy Shield Arc
        ctx.strokeStyle = isCritical
          ? "rgba(244, 63, 94, 0.78)"
          : "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shieldPct);
        ctx.stroke();

        // Subtle inner dashed containment ring
        ctx.save();
        ctx.rotate(performance.now() * 0.0008);
        ctx.strokeStyle = isCritical
          ? "rgba(244, 63, 94, 0.28)"
          : "rgba(34, 211, 238, 0.2)";
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 2. Directional Shield Impact Flash
        if (sim.hitFlash > 0) {
          ctx.strokeStyle = `rgba(244, 63, 94, ${sim.hitFlash})`;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, 34, sim.hitAngle - 0.7, sim.hitAngle + 0.7);
          ctx.stroke();
        }

        // 3. Rotating Ship Hull & Twin Railgun Barrels
        ctx.rotate(sim.turretAngle);

        // Outboard Wingtip Pods (unlocked at Double Guns LV 2+)
        if (sim.upgrades.multiGun >= 2) {
          ctx.fillStyle = "#0f172a";
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 1.5;
          ctx.fillRect(2, -17.5, 14, 3.5);
          ctx.strokeRect(2, -17.5, 14, 3.5);
          ctx.fillRect(2, 14, 14, 3.5);
          ctx.strokeRect(2, 14, 14, 3.5);
        }

        // Centerline Heavy Lance (unlocked at Double Guns LV 3)
        if (sim.upgrades.multiGun >= 3) {
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(14, -1.8, 16, 3.6);
        }

        // Twin forward railgun barrels
        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.75;
        ctx.fillRect(8, -9.5, 19, 4.5);
        ctx.strokeRect(8, -9.5, 19, 4.5);
        ctx.fillRect(8, 5, 19, 4.5);
        ctx.strokeRect(8, 5, 19, 4.5);

        // Muzzle accelerator tips
        ctx.fillStyle = "#7dd3fc";
        ctx.fillRect(24, -9, 3.5, 3.5);
        ctx.fillRect(24, 5.5, 3.5, 3.5);

        // Swept armored hull chassis
        ctx.fillStyle = "#0b1324";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(16, 0); // Nose prow
        ctx.lineTo(5, -13); // Forward port shoulder
        ctx.lineTo(-13, -16); // Port swept wingtip
        ctx.lineTo(-18, -7); // Port aft notch
        ctx.lineTo(-14, 0); // Aft reactor cowling
        ctx.lineTo(-18, 7); // Starboard aft notch
        ctx.lineTo(-13, 16); // Starboard swept wingtip
        ctx.lineTo(5, 13); // Forward starboard shoulder
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner hull armor panel lines
        ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-8, -9);
        ctx.moveTo(7, 0);
        ctx.lineTo(-8, 9);
        ctx.stroke();

        // Glowing central reactor core
        const coreGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, 7);
        coreGrad.addColorStop(0, "#ffffff");
        coreGrad.addColorStop(0.45, isCritical ? "#fb7185" : "#22d3ee");
        coreGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Particles & floating score popups
      for (const p of sim.particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      for (const ft of sim.floatingTexts) {
        ctx.fillStyle = ft.color;
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [simRef, aiRef, aiEnabled, lockedTarget]);

  const handlePointer = (e, isDown) => {
    if (aiEnabled) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointerRef.current.angle = Math.atan2(
      y - rect.height / 2,
      x - rect.width / 2
    );
    if (isDown !== undefined) pointerRef.current.active = isDown;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={(e) => handlePointer(e, true)}
      onPointerMove={(e) => handlePointer(e)}
      onPointerUp={(e) => handlePointer(e, false)}
      onPointerCancel={(e) => handlePointer(e, false)}
      className="block h-full w-full cursor-crosshair"
    />
  );
}
