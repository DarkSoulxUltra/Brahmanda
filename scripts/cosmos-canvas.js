/**
 * Brahmanda — 60fps Scroll-Driven Cosmic Canvas Engine
 * Hardware-friendly Canvas 2D renderer interpolating smoothly across all 7 creation stages.
 */

(function () {
  const canvas = document.getElementById("cosmos-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });

  let width = 0;
  let height = 0;
  let dpr = 1;
  let targetScrollProgress = 0; // 0.0 -> 6.0 across 7 stages
  let smoothProgress = 0;
  let mouseX = 0.5;
  let mouseY = 0.5;
  let lastTime = performance.now();
  let elapsed = 0;

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Particle pool (pre-allocated for zero GC jitter)
  const PARTICLE_COUNT = 150;
  const particles = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.pow(Math.random(), 0.7);
    particles.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00018,
      vy: (Math.random() - 0.5) * 0.00018,
      angle,
      radius,
      orbitSpeed: (0.04 + Math.random() * 0.14) * (i % 2 === 0 ? 1 : -1),
      size: 0.7 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      group: i % 5, // used for Gunas / Elements coloring
      gunaGroup: i % 3
    });
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener(
    "mousemove",
    (e) => {
      mouseX = e.clientX / Math.max(1, width);
      mouseY = e.clientY / Math.max(1, height);
    },
    { passive: true }
  );

  resize();

  window.BrahmandaCanvas = {
    setProgress(p) {
      targetScrollProgress = Math.max(0, Math.min(6, p));
    }
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function stageWeight(progress, index, widthRadius = 0.85) {
    const d = Math.abs(progress - index);
    if (d >= widthRadius) return 0;
    const x = 1 - d / widthRadius;
    return x * x * (3 - 2 * x); // smoothstep
  }

  function drawBackground(p, t) {
    // Base deep cosmic void #05050A shifting gently toward #0A0D22 in mid stages
    const midGlow =
      stageWeight(p, 1, 1.1) * 0.45 +
      stageWeight(p, 2, 1.1) * 0.55 +
      stageWeight(p, 3, 1.1) * 0.65 +
      stageWeight(p, 4, 1.1) * 0.45 +
      stageWeight(p, 5, 1.1) * 0.5 +
      stageWeight(p, 6, 1.1) * 0.4;

    const rTop = Math.round(lerp(5, 13, midGlow));
    const gTop = Math.round(lerp(5, 15, midGlow));
    const bTop = Math.round(lerp(10, 36, midGlow));

    const grad = ctx.createRadialGradient(
      width * (0.5 + (mouseX - 0.5) * 0.04),
      height * (0.48 + (mouseY - 0.5) * 0.04),
      0,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    grad.addColorStop(0, `rgb(${rTop + 4}, ${gTop + 5}, ${bTop + 10})`);
    grad.addColorStop(0.55, `rgb(${rTop}, ${gTop}, ${bTop})`);
    grad.addColorStop(1, "#040408");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  function drawStage2WatersAndEgg(w, t) {
    if (w <= 0.01) return;
    const cx = width * 0.5;
    const cy = height * 0.54;
    const baseR = Math.min(width, height) * 0.16;

    // Garbhodaka cosmic water ripples
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const cycle = ((t * 0.22 + i / 6) % 1);
      const rx = baseR * (0.8 + cycle * 3.4);
      const ry = rx * 0.32;
      ctx.beginPath();
      ctx.ellipse(cx, cy + baseR * 0.45, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - cycle) * 0.26 * w})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Golden Womb (Hiranyagarbha) radiant aura + rays
    const pulse = 1 + Math.sin(t * 1.6) * 0.045;
    const eggR = baseR * 0.78 * pulse * (0.7 + 0.3 * w);
    const glow = ctx.createRadialGradient(cx, cy, eggR * 0.08, cx, cy, eggR * 2.5);
    glow.addColorStop(0, `rgba(255, 242, 195, ${0.42 * w})`);
    glow.addColorStop(0.28, `rgba(212, 175, 55, ${0.26 * w})`);
    glow.addColorStop(0.65, `rgba(45, 212, 191, ${0.08 * w})`);
    glow.addColorStop(1, "rgba(5, 5, 10, 0)");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, eggR * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sacred rays
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.08);
    for (let r = 0; r < 12; r++) {
      ctx.rotate((Math.PI * 2) / 12);
      const rayGrad = ctx.createLinearGradient(0, 0, eggR * 2.3, 0);
      rayGrad.addColorStop(0, `rgba(212, 175, 55, ${0.18 * w})`);
      rayGrad.addColorStop(1, "rgba(212, 175, 55, 0)");
      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(eggR * 0.35, 0);
      ctx.lineTo(eggR * 2.3, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStage3Cymatics(w, t) {
    if (w <= 0.01) return;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxR = Math.min(width, height) * 0.38;

    ctx.save();
    ctx.translate(cx, cy);

    // Standing cymatic mandala waves
    for (let ring = 1; ring <= 4; ring++) {
      const rBase = (maxR * ring) / 4;
      const lobes = 6 + ring * 2;
      const amp = 7 + ring * 2.5;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.04) {
        const wave = Math.sin(a * lobes + t * (1.2 - ring * 0.18)) * amp * Math.sin(t * 0.9 + ring);
        const rad = rBase + wave;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle =
        ring % 2 === 0
          ? `rgba(56, 189, 248, ${0.18 * w})`
          : `rgba(212, 175, 55, ${0.22 * w})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStage4CausalOceanAura(w, t) {
    if (w <= 0.01) return;
    const cx = width * 0.5;
    const cy = height * 0.62;
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(width, height) * 0.45);
    glow.addColorStop(0, `rgba(232, 122, 144, ${0.18 * w})`);
    glow.addColorStop(0.45, `rgba(45, 212, 191, ${0.11 * w})`);
    glow.addColorStop(1, "rgba(5, 5, 10, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Soft wave horizon lines
    for (let row = 0; row < 4; row++) {
      ctx.beginPath();
      const yBase = height * (0.72 + row * 0.055);
      for (let x = 0; x <= width; x += 24) {
        const y =
          yBase +
          Math.sin(x * 0.008 + t * (0.8 + row * 0.2) + row) * (6 + row * 2);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.14 - row * 0.025) * w})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStage5GunaAura(w, t) {
    if (w <= 0.01) return;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const spread = Math.min(width, height) * 0.19;
    const tri = [
      { x: cx, y: cy - spread, color: "rgba(253, 230, 138," }, // Sattva
      { x: cx + spread * 0.9, y: cy + spread * 0.72, color: "rgba(249, 115, 22," }, // Rajas
      { x: cx - spread * 0.9, y: cy + spread * 0.72, color: "rgba(139, 92, 246," } // Tamas
    ];

    ctx.save();
    tri.forEach((node, idx) => {
      const dx = Math.cos(t * 0.6 + idx * 2.1) * 18;
      const dy = Math.sin(t * 0.7 + idx * 2.1) * 14;
      const g = ctx.createRadialGradient(node.x + dx, node.y + dy, 0, node.x + dx, node.y + dy, spread * 1.3);
      g.addColorStop(0, `${node.color} ${0.15 * w})`);
      g.addColorStop(1, `${node.color} 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(node.x + dx, node.y + dy, spread * 1.3, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawStage7KalachakraAura(w, t) {
    if (w <= 0.01) return;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const r = Math.min(width, height) * 0.36;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.05);
    ctx.strokeStyle = `rgba(212, 175, 55, ${0.13 * w})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(232, 122, 144, ${0.1 * w})`;
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.strokeStyle = `rgba(212, 175, 55, ${0.12 * w})`;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles(p, t, dt) {
    const w1 = stageWeight(p, 0, 1.0);
    const w2 = stageWeight(p, 1, 0.9);
    const w3 = stageWeight(p, 2, 0.9);
    const w5 = stageWeight(p, 4, 0.9);
    const w6 = stageWeight(p, 5, 0.9);
    const w7 = stageWeight(p, 6, 0.9);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const minDim = Math.min(width, height);

    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      if (!prefersReducedMotion) {
        pt.x = (pt.x + pt.vx * dt + 1) % 1;
        pt.y = (pt.y + pt.vy * dt + 1) % 1;
        pt.angle += pt.orbitSpeed * dt * 0.00045;
      }

      // Free floating position
      const freeX = pt.x * width + (mouseX - 0.5) * 18 * (pt.size / 2);
      const freeY = pt.y * height + (mouseY - 0.5) * 18 * (pt.size / 2);

      // Orbital / mandala position for stages 3 & 7
      const orbitBlend = Math.min(1, w3 * 0.55 + w7 * 0.85);
      const orbitR = (0.14 + pt.radius * 0.36) * minDim;
      const orbX = cx + Math.cos(pt.angle) * orbitR;
      const orbY = cy + Math.sin(pt.angle) * orbitR;

      const px = lerp(freeX, orbX, orbitBlend);
      const py = lerp(freeY, orbY, orbitBlend);

      const breathe = 0.45 + 0.55 * Math.sin(t * (0.9 + pt.size * 0.3) + pt.phase);
      let alpha = 0.25 + breathe * 0.48;
      // Stage 1: slightly sparser, quieter golden motes
      if (w1 > 0.5 && i > 75) alpha *= 1 - (w1 - 0.5) * 1.4;

      let color = `rgba(212, 175, 55, ${alpha})`;
      if (w2 > 0.35 && i % 3 === 0) {
        color = `rgba(56, 189, 248, ${alpha * 0.85})`;
      } else if (w5 > 0.35) {
        if (pt.gunaGroup === 0) color = `rgba(253, 230, 138, ${alpha})`;
        else if (pt.gunaGroup === 1) color = `rgba(249, 115, 22, ${alpha * 0.85})`;
        else color = `rgba(167, 139, 250, ${alpha * 0.85})`;
      } else if (w6 > 0.35) {
        const elemColors = [
          `rgba(167, 139, 250, ${alpha})`,
          `rgba(56, 189, 248, ${alpha})`,
          `rgba(245, 158, 11, ${alpha})`,
          `rgba(45, 212, 191, ${alpha})`,
          `rgba(212, 175, 55, ${alpha})`
        ];
        color = elemColors[pt.group];
      }

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, pt.size * (0.85 + breathe * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function frame(now) {
    const dt = Math.min(50, now - lastTime);
    lastTime = now;
    if (!prefersReducedMotion) {
      elapsed += dt * 0.001;
    }

    smoothProgress += (targetScrollProgress - smoothProgress) * (prefersReducedMotion ? 1 : 0.08);

    drawBackground(smoothProgress, elapsed);
    drawStage2WatersAndEgg(stageWeight(smoothProgress, 1, 0.95), elapsed);
    drawStage3Cymatics(stageWeight(smoothProgress, 2, 0.95), elapsed);
    drawStage4CausalOceanAura(stageWeight(smoothProgress, 3, 0.95), elapsed);
    drawStage5GunaAura(stageWeight(smoothProgress, 4, 0.95), elapsed);
    drawStage7KalachakraAura(stageWeight(smoothProgress, 6, 0.95), elapsed);
    drawParticles(smoothProgress, elapsed, dt);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
