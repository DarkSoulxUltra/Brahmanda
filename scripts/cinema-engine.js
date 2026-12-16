/**
 * Brahmanda — Detailed 12-Chapter Cosmic Cinema Engine
 * Features:
 * - Offscreen dual-buffer cross-dissolve compositing (zero alpha clobbering / ghosting)
 * - Continuous camera zoom bridges (Ch 2->3 golden Brahmanda -> Big Bang; Ch 5->6 Brahma push-in)
 * - Single locked TTS voice + phonetic script + utterance-end sync lock
 */

window.BrahmandaCinema = (function () {
  const DATA = window.BRAHMANDA_DATA;
  const SCENES = (DATA && DATA.cinemaScenes) || [];

  let totalDuration = 0;
  const timeline = SCENES.map((s) => {
    const start = totalDuration;
    totalDuration += s.duration;
    return { ...s, start, end: totalDuration };
  });

  const W = 1280;
  const H = 720;
  const CROSSFADE_SEC = 1.6;

  let canvas = null;
  let mainCtx = null;
  let offCanvas = null;
  let offCtx = null;
  let ctx = null; // active drawing context (swapped cleanly between mainCtx & offCtx)

  let overlayEl = null;
  let rafId = null;
  let isOpen = false;
  let isPlaying = false;
  let currentTime = 0;
  let playbackSpeed = 1;
  let lastFrameTs = performance.now();
  let lastSpokenIdx = -1;
  let voiceEnabled = false;
  let lockedVoice = null;
  let activeUtterance = null;
  let isUtteranceActive = false;
  let utteranceStartedAt = 0;
  let utteranceEndedAt = 0;
  let waitingForNarration = false;

  let mediaRecorder = null;
  let recordedChunks = [];
  let isRecording = false;
  let onTickCallback = null;

  const stars = Array.from({ length: 200 }, (_, i) => ({
    x: ((i * 73.13) % 1) * W,
    y: ((i * 37.71) % 1) * H,
    r: 0.6 + (i % 4) * 0.45,
    phase: i * 0.7,
    hue: i % 5 === 0 ? "#38BDF8" : i % 7 === 0 ? "#E87A90" : "#F3E09D"
  }));

  const bubbles = Array.from({ length: 48 }, (_, i) => ({
    seed: i,
    offset: i / 48,
    ox: 320 + (i % 8) * 76 + Math.sin(i * 1.9) * 26,
    oy: 458 - (i % 3) * 18,
    vx: Math.sin(i * 2.3) * 0.36 + ((i % 5) - 2) * 0.14,
    vy: -(0.52 + (i % 4) * 0.2),
    maxR: 11 + (i % 6) * 8,
    hue: i % 3 === 0 ? "#D4AF37" : i % 3 === 1 ? "#38BDF8" : "#E87A90"
  }));

  const burstRays = Array.from({ length: 72 }, (_, i) => ({
    angle: (i / 72) * Math.PI * 2 + (i % 3) * 0.03,
    len: 0.42 + (i % 5) * 0.14,
    speed: 0.7 + (i % 4) * 0.25,
    color: i % 3 === 0 ? "#FFFBEB" : i % 3 === 1 ? "#D4AF37" : "#38BDF8"
  }));

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }
  function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
    return t * t * (3 - 2 * t);
  }
  function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp01(t), 3);
  }
  function easeInOut(t) {
    t = clamp01(t);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function getSceneAt(t) {
    for (let i = 0; i < timeline.length; i++) {
      if (t < timeline[i].end || i === timeline.length - 1) {
        const sc = timeline[i];
        const local = clamp01((t - sc.start) / Math.max(0.001, sc.duration));
        return { index: i, scene: sc, local };
      }
    }
    return { index: 0, scene: timeline[0], local: 0 };
  }

  /* ------------------------------------------------------------------------
     Single Consistent Female Narrator Voice Lock (Same voice Ch 01 -> Ch 12)
     ------------------------------------------------------------------------ */
  function resolveLockedVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    if (lockedVoice && voices.some((v) => v.voiceURI === lockedVoice.voiceURI)) {
      return lockedVoice;
    }
    // Prefer clear, calm female English voice (matching Chrome/Windows default lady narrator)
    // and avoid fast en-IN male voices so all 12 chapters share the exact Chapter 1 voice.
    lockedVoice =
      voices.find((v) => /Google US English/i.test(v.name)) ||
      voices.find((v) => /Microsoft (Aria|Jenny|Zira|Sonia|Libby|Hazel|Eva)/i.test(v.name)) ||
      voices.find((v) => /Google UK English Female/i.test(v.name)) ||
      voices.find((v) => /Samantha|Victoria|Karen|Moira|Female/i.test(v.name) && /^en/i.test(v.lang)) ||
      voices.find((v) => v.default && /^en[-_](US|GB)/i.test(v.lang)) ||
      voices.find((v) => /^en[-_](US|GB)/i.test(v.lang)) ||
      voices.find((v) => /^en/i.test(v.lang)) ||
      voices[0];
    return lockedVoice;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    resolveLockedVoice();
    if (typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", resolveLockedVoice);
    }
  }

  function cancelSpeech() {
    isUtteranceActive = false;
    waitingForNarration = false;
    activeUtterance = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function speakScene(idx) {
    if (!voiceEnabled || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const sc = timeline[idx];
    if (!sc) return;

    const spokenBody = sc.speechText || `${sc.title}. ${sc.narration}`;
    const utter = new SpeechSynthesisUtterance(spokenBody);
    const voice = resolveLockedVoice();
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    } else {
      utter.lang = "en-US";
    }
    // Calm, unhurried documentary delivery across every single chapter
    utter.rate = Math.min(1.22, Math.max(0.76, playbackSpeed * 0.88));
    utter.pitch = 0.96;

    activeUtterance = utter;
    isUtteranceActive = true;
    utteranceStartedAt = performance.now();
    utteranceEndedAt = 0;
    waitingForNarration = false;

    utter.onstart = () => {
      if (activeUtterance === utter) {
        isUtteranceActive = true;
        utteranceStartedAt = performance.now();
      }
    };
    utter.onend = () => {
      if (activeUtterance === utter) {
        isUtteranceActive = false;
        utteranceEndedAt = performance.now();
      }
    };
    utter.onerror = () => {
      if (activeUtterance === utter) {
        isUtteranceActive = false;
        utteranceEndedAt = performance.now();
      }
    };

    window.speechSynthesis.speak(utter);
  }

  function drawCallout(x, y, title, sub, color = "#FDE68A", align = "center", alpha = 1) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.font = "600 13px Cinzel, serif";
    if (title) ctx.fillText(title, x, y);
    if (sub) {
      ctx.fillStyle = "rgba(181, 184, 204, 0.9)";
      ctx.font = "400 11.5px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(sub, x, y + (title ? 17 : 0));
    }
    ctx.restore();
  }

  function drawStarfield(alpha, timeSec, swirl = 0) {
    if (alpha <= 0.01) return;
    ctx.save();
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = 0.45 + 0.55 * Math.sin(timeSec * 1.4 + s.phase);
      let sx = s.x;
      let sy = s.y;
      if (swirl > 0.001) {
        const dx = sx - W * 0.5;
        const dy = sy - H * 0.5;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx) + swirl * (1 / (1 + dist * 0.003));
        sx = W * 0.5 + Math.cos(ang) * dist;
        sy = H * 0.5 + Math.sin(ang) * dist;
      }
      ctx.globalAlpha = alpha * twinkle;
      ctx.fillStyle = s.hue;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOceanWaves(yBase, colorA, colorB, t, alpha = 1) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const oceanGrad = ctx.createLinearGradient(0, yBase - 30, 0, H);
    oceanGrad.addColorStop(0, "rgba(10, 22, 54, 0.15)");
    oceanGrad.addColorStop(0.35, "rgba(12, 34, 72, 0.78)");
    oceanGrad.addColorStop(1, "#040611");
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, yBase - 10, W, H - yBase + 10);

    for (let row = 0; row < 6; row++) {
      const yRow = yBase + row * 34;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 24) {
        const y =
          yRow +
          Math.sin(x * 0.01 + t * (1.1 + row * 0.18) + row) * (6 + row * 1.5) +
          Math.cos(x * 0.005 - t * 0.7) * 4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = row % 2 === 0 ? colorA : colorB;
      ctx.globalAlpha = alpha * (0.45 - row * 0.06);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawVishnuOnShesha(cx, cy, scale, t, breathing = true, showNavelLotus = false, lotusOpen = 0, fourFaces = false, alpha = 1) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    const breath = breathing ? Math.sin(t * 1.35) * 4.5 : 0;

    const aura = ctx.createRadialGradient(-20, -20, 20, -20, -20, 310);
    aura.addColorStop(0, "rgba(56, 189, 248, 0.28)");
    aura.addColorStop(0.45, "rgba(212, 175, 55, 0.14)");
    aura.addColorStop(1, "rgba(5, 5, 10, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(-20, -20, 310, 0, Math.PI * 2);
    ctx.fill();

    // Ananta Shesha Coils
    ctx.save();
    for (let coil = 0; coil < 3; coil++) {
      ctx.beginPath();
      const oy = 48 + coil * 18;
      ctx.moveTo(-210 + coil * 16, oy);
      ctx.bezierCurveTo(-110, oy - 22, 95, oy + 22, 205 - coil * 12, oy - 6);
      ctx.strokeStyle = coil === 0 ? "#FDE68A" : "#D4AF37";
      ctx.lineWidth = 14 - coil * 2;
      ctx.lineCap = "round";
      ctx.globalAlpha = alpha * (0.72 - coil * 0.14);
      ctx.stroke();
    }

    const hoodX = -170;
    const hoodY = -20;
    for (let h = -3; h <= 3; h++) {
      const ang = h * 0.18 - 0.3;
      const hx = hoodX + Math.sin(ang) * 78;
      const hy = hoodY - Math.cos(ang) * 92 + Math.sin(t * 1.5 + h) * 2.5;
      ctx.beginPath();
      ctx.moveTo(hoodX + 18, hoodY + 62);
      ctx.quadraticCurveTo(hoodX - 28, hoodY + 10, hx, hy);
      ctx.strokeStyle = "#F3E09D";
      ctx.lineWidth = 6.5;
      ctx.globalAlpha = alpha * 0.82;
      ctx.stroke();
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath();
      ctx.arc(hx, hy - 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Vishnu Reclining Form
    ctx.save();
    const halo = ctx.createRadialGradient(-105, -24, 6, -105, -24, 52);
    halo.addColorStop(0, "rgba(253, 230, 138, 0.75)");
    halo.addColorStop(0.6, "rgba(212, 175, 55, 0.25)");
    halo.addColorStop(1, "rgba(212, 175, 55, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(-105, -24, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#D4AF37";
    ctx.beginPath();
    ctx.moveTo(-125, -34);
    ctx.lineTo(-152, -46);
    ctx.lineTo(-132, -16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#1E3A8A";
    ctx.strokeStyle = "#F3E09D";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-108, -22, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-92, -10 - breath * 0.4);
    ctx.quadraticCurveTo(-25, -32 - breath, 38, -8 - breath * 0.3);
    ctx.quadraticCurveTo(118, -2, 175, 16);
    ctx.quadraticCurveTo(182, 34, 155, 38);
    ctx.quadraticCurveTo(50, 42, -88, 28);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(-90, -25, 170, 35);
    bodyGrad.addColorStop(0, "#1E40AF");
    bodyGrad.addColorStop(0.42, "#1D4ED8");
    bodyGrad.addColorStop(0.5, "#D4AF37");
    bodyGrad.addColorStop(1, "#B45309");
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = "#FDE68A";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = "#F43F5E";
    ctx.beginPath();
    ctx.arc(-55, -2 - breath * 0.5, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Sudarshana Cakra
    ctx.beginPath();
    ctx.moveTo(-62, -12 - breath * 0.4);
    ctx.quadraticCurveTo(-52, -62, -18, -74);
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.save();
    ctx.translate(-14, -84);
    ctx.rotate(t * 2.2);
    ctx.strokeStyle = "#FDE68A";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    for (let sp = 0; sp < 8; sp++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
    }
    ctx.restore();

    // Conch
    ctx.beginPath();
    ctx.moveTo(-88, 4);
    ctx.quadraticCurveTo(-76, -34, -52, -48);
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.ellipse(-48, -54, 7, 11, 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Navel Lotus & Brahma
    if (showNavelLotus && lotusOpen > 0.02) {
      const navelX = -6;
      const navelY = -14 - breath * 0.6;
      const stalkH = 195 * easeOutCubic(Math.min(1, lotusOpen * 1.45));
      const topX = navelX + Math.sin(t * 0.9) * 5;
      const topY = navelY - stalkH;

      const stalkGrad = ctx.createLinearGradient(navelX, navelY, topX, topY);
      stalkGrad.addColorStop(0, "#2DD4BF");
      stalkGrad.addColorStop(0.5, "#D4AF37");
      stalkGrad.addColorStop(1, "#E87A90");
      ctx.strokeStyle = stalkGrad;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(navelX, navelY);
      ctx.bezierCurveTo(navelX - 24, navelY - stalkH * 0.4, topX + 22, navelY - stalkH * 0.72, topX, topY);
      ctx.stroke();

      const bloom = easeOutCubic(clamp01((lotusOpen - 0.18) / 0.62));
      if (bloom > 0.01) {
        ctx.save();
        ctx.translate(topX, topY);

        const lotusGlow = ctx.createRadialGradient(0, -18, 5, 0, -18, 95 * bloom);
        lotusGlow.addColorStop(0, "rgba(253, 230, 138, 0.75)");
        lotusGlow.addColorStop(0.55, "rgba(232, 122, 144, 0.3)");
        lotusGlow.addColorStop(1, "rgba(5, 5, 10, 0)");
        ctx.fillStyle = lotusGlow;
        ctx.beginPath();
        ctx.arc(0, -18, 95 * bloom, 0, Math.PI * 2);
        ctx.fill();

        const petalAngles = [-1.18, -0.8, -0.42, 0, 0.42, 0.8, 1.18];
        petalAngles.forEach((ang, idx) => {
          ctx.save();
          ctx.rotate(ang * bloom);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(-16, -34 * bloom, 0, -70 * bloom);
          ctx.quadraticCurveTo(16, -34 * bloom, 0, 0);
          ctx.fillStyle = idx % 2 === 0 ? "#E87A90" : "#D4AF37";
          ctx.globalAlpha = alpha * 0.88;
          ctx.fill();
          ctx.strokeStyle = "#FEF3C7";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        });

        if (bloom > 0.3) {
          const brahmaAlpha = clamp01((bloom - 0.3) / 0.6);
          ctx.globalAlpha = alpha * brahmaAlpha;
          ctx.fillStyle = "#D4AF37";
          ctx.beginPath();
          ctx.moveTo(-18, -8 * bloom);
          ctx.quadraticCurveTo(0, -32 * bloom, 18, -8 * bloom);
          ctx.closePath();
          ctx.fill();

          if (fourFaces) {
            ctx.fillStyle = "#FDE68A";
            ctx.beginPath();
            ctx.arc(-11, -33 * bloom, 8.5, 0, Math.PI * 2);
            ctx.arc(11, -33 * bloom, 8.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#FFFBEB";
          ctx.beginPath();
          ctx.arc(0, -35 * bloom, 11.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#FFFBEB";
          ctx.font = "600 12px Cinzel, serif";
          ctx.textAlign = "center";
          ctx.fillText("CATURMUKHA BRAHMĀ", 0, -56 * bloom);
        }
        ctx.restore();
      }
    }

    ctx.restore();
    ctx.restore();
  }

  /* ========================================================================
     12 DISTINCT, SEAMLESS SCENE RENDERERS
     ======================================================================== */

  // 01: Void -> Tad Ekam -> Tapas & Kama
  function renderScene1(local, t) {
    ctx.fillStyle = "#030308";
    ctx.fillRect(0, 0, W, H);
    drawStarfield(0.08 + smoothstep(0.7, 1.0, local) * 0.22, t);

    const cx = W * 0.5;
    const cy = H * 0.5;
    const pulse = 1 + Math.sin(t * 2.1) * 0.1;
    const stir = smoothstep(0.25, 0.72, local);
    const labelAlpha = 1 - smoothstep(0.84, 0.98, local);

    const glowR = (95 + stir * 110) * pulse;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, glowR);
    grad.addColorStop(0, "rgba(255, 251, 235, 0.96)");
    grad.addColorStop(0.14, `rgba(212, 175, 55, ${0.45 + stir * 0.35})`);
    grad.addColorStop(0.5, `rgba(249, 115, 22, ${stir * 0.2})`);
    grad.addColorStop(1, "rgba(3, 3, 8, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    if (stir > 0.02) {
      for (let r = 1; r <= 3; r++) {
        ctx.strokeStyle = `rgba(249, 115, 22, ${(0.38 - r * 0.09) * stir})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(cx, cy, (22 + r * 26) * (0.8 + stir * 0.35), 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.globalAlpha = labelAlpha;
    ctx.fillStyle = "#F3E09D";
    ctx.font = "600 24px 'Noto Serif Devanagari', serif";
    ctx.textAlign = "center";
    ctx.fillText("तदेकम् · TAD EKAM", cx, cy + 88);

    const phaseLabel =
      local < 0.32
        ? "NO SAT · NO ASAT · BREATHLESS STILLNESS"
        : local < 0.68
        ? "TAPAS (PRIMORDIAL HEAT) STIRS THE VOID"
        : "KĀMA: FIRST SEED OF COSMIC MIND (MANASO RETAḤ)";
    drawCallout(cx, cy + 122, phaseLabel, "Rig Veda 10.129.1–4 · Quantum Vacuum Singularity", "#38BDF8");
    ctx.restore();
  }

  // 02: Maha-Vishnu Exhales Multiverses -> Fades Ocean & Bubbles, Centers Our Golden Egg at (W/2, H/2)
  function renderScene2(local, t) {
    const focusOnOurs = smoothstep(0.62, 0.94, local);
    const bgAlpha = 1 - focusOnOurs;

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#040614");
    bg.addColorStop(0.6, "#0B112B");
    bg.addColorStop(1, "#040611");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    drawStarfield(0.55 * (1 - focusOnOurs * 0.8), t);
    drawOceanWaves(485, "#38BDF8", "#2DD4BF", t, 0.9 * bgAlpha);

    const vScale = 1.12 - focusOnOurs * 0.25;
    drawVishnuOnShesha(W * 0.48, 450, vScale, t, true, false, 0, false, bgAlpha);

    const breathPhase = 0.5 + 0.5 * Math.sin(t * 1.35);
    bubbles.forEach((b) => {
      const life = (local * 1.35 + b.offset) % 1;
      const bx = b.ox + b.vx * life * 540 + Math.sin(t * 1.2 + b.seed) * 14;
      const by = b.oy + b.vy * life * 420 - breathPhase * 12;
      const rad = b.maxR * Math.sin(life * Math.PI) * 1.25;
      if (rad < 1.5 || bgAlpha <= 0.02) return;

      ctx.save();
      const bGlow = ctx.createRadialGradient(bx - rad * 0.25, by - rad * 0.25, 1, bx, by, rad);
      bGlow.addColorStop(0, "rgba(255, 255, 255, 0.85)");
      bGlow.addColorStop(0.35, b.hue);
      bGlow.addColorStop(1, "rgba(17, 19, 43, 0.08)");
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.85 * bgAlpha;
      ctx.fillStyle = bGlow;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      if (rad > 11) {
        ctx.strokeStyle = "rgba(253, 230, 138, 0.6)";
        ctx.beginPath();
        ctx.ellipse(bx, by, rad * 0.55, rad * 0.22, t + b.seed, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    drawCallout(100, 150, "KĀRAṆĀRṆAVA (CAUSAL OCEAN)", "Ananta-jagad-aṇḍa-sa-roma-kūpaḥ", "#38BDF8", "left", bgAlpha);
    drawCallout(980, 165, "COUNTLESS BRAHMĀṆḌAS", "Multiverses exhaled from every pore", "#FDE68A", "center", bgAlpha);

    // Hero Golden Brahmanda gliding cleanly to exact center (W/2, H/2) with radius 88px
    if (local > 0.52) {
      const glide = easeInOut((local - 0.52) / 0.42);
      const hx = W * 0.64 + (W * 0.5 - W * 0.64) * glide;
      const hy = 215 + (H * 0.5 - 215) * glide;
      const hr = 22 + glide * 66; // reaches 88px at end

      const hg = ctx.createRadialGradient(hx, hy, 2, hx, hy, hr * 2.2);
      hg.addColorStop(0, "#FFFFFF");
      hg.addColorStop(0.28, "#FFFBEB");
      hg.addColorStop(0.55, "rgba(212, 175, 55, 0.78)");
      hg.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = `rgba(243, 224, 157, ${0.75 * glide})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const textAlpha = smoothstep(0.56, 0.72, local) * (1 - smoothstep(0.9, 0.99, local));
      drawCallout(hx, hy + hr + 34, "ENTERING OUR BRAHMĀṆḌA", "1 of infinite cosmic eggs", "#FFFBEB", "center", textAlpha);
    }
  }

  // 03: Immediately compresses Scene 02's centered r=88 Egg (0.0->0.14) and detonates Big Bang (0.14->1.0)
  function renderScene3(local, t) {
    ctx.fillStyle = "#05050B";
    ctx.fillRect(0, 0, W, H);
    const cx = W * 0.5;
    const cy = H * 0.5;

    if (local < 0.14) {
      const comp = easeInOut(local / 0.14);
      const r = 88 * (1 - comp * 0.82);
      const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.2);
      aura.addColorStop(0, "#FFFFFF");
      aura.addColorStop(0.45, "#D4AF37");
      aura.addColorStop(1, "rgba(5, 5, 10, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const exp = easeOutCubic((local - 0.14) / 0.86);
      drawStarfield(exp * 0.9, t);

      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.22 * exp})`;
      ctx.lineWidth = 1;
      const gridScale = 0.2 + exp * 1.1;
      for (let gx = -6; gx <= 6; gx++) {
        ctx.beginPath();
        ctx.moveTo(cx + gx * 95 * gridScale, cy - 320 * gridScale);
        ctx.lineTo(cx + gx * 95 * gridScale, cy + 320 * gridScale);
        ctx.stroke();
      }
      for (let gy = -4; gy <= 4; gy++) {
        ctx.beginPath();
        ctx.moveTo(cx - 560 * gridScale, cy + gy * 80 * gridScale);
        ctx.lineTo(cx + 560 * gridScale, cy + gy * 80 * gridScale);
        ctx.stroke();
      }
      ctx.restore();

      const flashAlpha = Math.max(0, 1 - exp * 1.75);
      if (flashAlpha > 0.01) {
        const flash = ctx.createRadialGradient(cx, cy, 4, cx, cy, 520 * exp);
        flash.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
        flash.addColorStop(0.35, `rgba(212, 175, 55, ${flashAlpha * 0.7})`);
        flash.addColorStop(1, "rgba(5, 5, 10, 0)");
        ctx.fillStyle = flash;
        ctx.fillRect(0, 0, W, H);
      }

      if (exp > 0.36) {
        const split = easeOutCubic((exp - 0.36) / 0.64);
        ctx.save();
        ctx.strokeStyle = "rgba(243, 224, 157, 0.72)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy - 34 * split, 170, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy + 34 * split, 170, Math.PI * 0.08, Math.PI * 0.92);
        ctx.stroke();
        ctx.restore();
        drawCallout(cx, 128, "DYAUḤ (HEAVEN SHELL)", "Upper hemisphere of Brahmāṇḍa", "#FDE68A", "center", split);
        drawCallout(cx, 595, "PṚTHVĪ (EARTH & WATERS)", "Lower hemisphere (Manusmṛti 1.12)", "#2DD4BF", "center", split);
      }

      burstRays.forEach((ray, i) => {
        const dist = exp * 440 * ray.len * ray.speed;
        const px = cx + Math.cos(ray.angle) * dist;
        const py = cy + Math.sin(ray.angle) * dist;
        ctx.strokeStyle = ray.color;
        ctx.globalAlpha = 0.5 * (1 - exp * 0.35);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ray.angle) * dist * 0.42, cy + Math.sin(ray.angle) * dist * 0.42);
        ctx.lineTo(px, py);
        ctx.stroke();
        if (exp > 0.3) {
          ctx.fillStyle = i % 2 === 0 ? "#FDE68A" : "#38BDF8";
          ctx.globalAlpha = (exp - 0.3) * 1.3;
          ctx.beginPath();
          ctx.arc(px, py, 2 + (i % 4), 0, Math.PI * 2);
          ctx.fill();
        }
      });
      ctx.globalAlpha = 1;

      const stageTag =
        exp < 0.35
          ? "COSMIC INFLATION · SPACETIME EXPANDS"
          : exp < 0.7
          ? "QUARK-GLUON PLASMA & PHOTON RADIATION"
          : "E = mc² · ENERGY CONDENSING INTO MASS";
      drawCallout(70, 635, stageTag, "Big Bang Epoch Parallel", "#38BDF8", "left");
    }
  }

  // 04: Pranava (Om), A-U-M + Turiya & Acoustic Waves
  function renderScene4(local, t) {
    ctx.fillStyle = "#060818";
    ctx.fillRect(0, 0, W, H);
    drawStarfield(0.75, t);

    const cx = W * 0.5;
    const cy = H * 0.46;

    for (let ring = 1; ring <= 6; ring++) {
      const baseR = ring * 48 + Math.sin(t * 2 + ring) * 6;
      const lobes = 6 + ring * 2;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.04; a += 0.03) {
        const dr = Math.sin(a * lobes + t * 1.8) * (7 + ring * 1.5);
        const rx = cx + Math.cos(a) * (baseR + dr);
        const ry = cy + Math.sin(a) * (baseR + dr);
        if (a === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.strokeStyle = ring % 2 === 0 ? "rgba(56, 189, 248, 0.48)" : "rgba(212, 175, 55, 0.52)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = "rgba(212, 175, 55, 0.85)";
    ctx.shadowBlur = 32;
    ctx.fillStyle = "#FFFBEB";
    ctx.font = "600 128px 'Noto Serif Devanagari', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ॐ", 0, 8);
    ctx.restore();

    const activePill = Math.min(3, Math.floor(local * 4));
    const matras = [
      { k: "अ · A-KĀRA", d: "Gross Waking Cosmos" },
      { k: "उ · U-KĀRA", d: "Subtle Dream Matrix" },
      { k: "म · MA-KĀRA", d: "Causal Seed State" },
      { k: "· · TURĪYA", d: "Silent Eternal Witness" }
    ];
    matras.forEach((m, idx) => {
      const mx = 230 + idx * 273;
      const isAct = idx === activePill;
      ctx.save();
      ctx.fillStyle = isAct ? "rgba(212,175,55,0.22)" : "rgba(11,13,32,0.75)";
      ctx.strokeStyle = isAct ? "#D4AF37" : "rgba(255,255,255,0.16)";
      ctx.lineWidth = isAct ? 1.8 : 1;
      ctx.beginPath();
      ctx.roundRect(mx - 110, 588, 220, 56, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawCallout(mx, 611, m.k, m.d, isAct ? "#FDE68A" : "#B5B8CC");
    });
  }

  // 05: Garbhodakashayi Vishnu Sleeping + Lotus + Smooth Zoom to Brahma (bridges cleanly into Scene 06)
  function renderScene5(local, t) {
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.35, 30, W * 0.5, H * 0.5, W * 0.65);
    bg.addColorStop(0, "#121536");
    bg.addColorStop(0.6, "#080A1A");
    bg.addColorStop(1, "#04040A");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const camPush = smoothstep(0.76, 1.0, local);
    const labelFade = 1 - smoothstep(0.74, 0.92, local);

    ctx.save();
    const camScale = 1 + camPush * 0.92;
    const camShiftY = camPush * 124;
    ctx.translate(W * 0.5, H * 0.5);
    ctx.scale(camScale, camScale);
    ctx.translate(-W * 0.5, -H * 0.5 + camShiftY);

    ctx.save();
    ctx.strokeStyle = `rgba(212, 175, 55, ${0.25 * (1 - camPush)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.52, 570, 325, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawStarfield(0.65, t);
    drawOceanWaves(500, "#2DD4BF", "#38BDF8", t, 0.92 * (1 - camPush * 0.78));
    drawVishnuOnShesha(W * 0.5, 475, 1.05, t, true, true, Math.min(1, local * 1.18), true, 1 - camPush * 0.55);
    ctx.restore();

    drawCallout(95, 525, "GARBHODAKA OCEAN", "Waters filling half the Brahmāṇḍa", "#2DD4BF", "left", labelFade);
    drawCallout(1040, 445, "ANANTA ŚEṢA", "Cosmic Serpent of Eternity", "#FDE68A", "center", labelFade);
    if (local > 0.32) {
      drawCallout(990, 215, "LOKA-PADMA (LOTUS)", "Blueprint of all 14 worlds", "#E87A90", "center", smoothstep(0.32, 0.48, local) * labelFade);
    }
  }

  // 06: Brahma's Tapas & Sacred Mandala Blueprint (centered Brahma receives Scene 5's push-in)
  function renderScene6(local, t) {
    ctx.fillStyle = "#060816";
    ctx.fillRect(0, 0, W, H);
    drawStarfield(0.65, t);

    const cx = W * 0.5;
    const cy = H * 0.5;
    const unfold = easeOutCubic(local);

    ctx.save();
    ctx.translate(cx, cy);
    for (let ring = 1; ring <= 4; ring++) {
      ctx.rotate(t * 0.08 * (ring % 2 === 0 ? 1 : -1));
      ctx.strokeStyle = ring % 2 === 0 ? "rgba(56, 189, 248, 0.42)" : "rgba(212, 175, 55, 0.48)";
      ctx.lineWidth = 1.4;
      const rad = ring * 68 * unfold;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();

      if (ring >= 2) {
        const triR = rad * 0.92;
        ctx.beginPath();
        ctx.moveTo(0, -triR);
        ctx.lineTo(triR * 0.866, triR * 0.5);
        ctx.lineTo(-triR * 0.866, triR * 0.5);
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, triR);
        ctx.lineTo(triR * 0.866, -triR * 0.5);
        ctx.lineTo(-triR * 0.866, -triR * 0.5);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
    halo.addColorStop(0, "rgba(255, 251, 235, 0.95)");
    halo.addColorStop(0.45, "rgba(232, 122, 144, 0.45)");
    halo.addColorStop(1, "rgba(6, 8, 22, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 90, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1A1205";
    ctx.font = "600 22px 'Noto Serif Devanagari', serif";
    ctx.textAlign = "center";
    ctx.fillText("ब्रह्मा", cx, cy + 7);

    const dirs = [
      { x: 0, y: -230, lbl: "ṚGVEDA · EAST" },
      { x: 315, y: 0, lbl: "YAJURVEDA · SOUTH" },
      { x: 0, y: 230, lbl: "SĀMAVEDA · WEST" },
      { x: -315, y: 0, lbl: "ATHARVAVEDA · NORTH" }
    ];
    dirs.forEach((d) => {
      drawCallout(cx + d.x, cy + d.y, d.lbl, "Śabda-Brahman Blueprint", "#FDE68A", "center", unfold);
    });
  }

  // 07: Samkhya 25 Tattvas & 3-Way Ahamkara Split
  function renderScene7(local, t) {
    ctx.fillStyle = "#060714";
    ctx.fillRect(0, 0, W, H);
    drawStarfield(0.6, t);

    const cx = W * 0.34;
    const cy = H * 0.5;
    const breakP = easeInOut(local);
    const orbitR = 84 + breakP * 38;
    const rot = t * (0.6 + breakP * 0.65);

    const gunas = [
      { label: "SATTVA", color: "#FDE68A", ang: rot },
      { label: "RAJAS", color: "#F97316", ang: rot + (Math.PI * 2) / 3 },
      { label: "TAMAS", color: "#8B5CF6", ang: rot + (Math.PI * 4) / 3 }
    ];

    ctx.beginPath();
    gunas.forEach((g, idx) => {
      const gx = cx + Math.cos(g.ang) * orbitR;
      const gy = cy + Math.sin(g.ang) * orbitR;
      if (idx === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    });
    ctx.closePath();
    ctx.strokeStyle = "rgba(212, 175, 55, 0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
    ctx.strokeStyle = "#38BDF8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFFBEB";
    ctx.font = "600 11px Cinzel, serif";
    ctx.textAlign = "center";
    ctx.fillText("PURUṢA", cx, cy + 4);

    gunas.forEach((g) => {
      const gx = cx + Math.cos(g.ang) * orbitR;
      const gy = cy + Math.sin(g.ang) * orbitR;
      const gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 44);
      gg.addColorStop(0, "#FFFFFF");
      gg.addColorStop(0.45, g.color);
      gg.addColorStop(1, "rgba(5, 5, 10, 0)");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gx, gy, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(g.label, gx, gy + 4);
    });

    const treeAlpha = easeOutCubic(clamp01((local - 0.12) / 0.55));
    ctx.save();
    ctx.globalAlpha = treeAlpha;
    const nodes = [
      { x: 760, y: 185, t: "MAHAT / BUDDHI", s: "Cosmic Intelligence", c: "#FDE68A" },
      { x: 760, y: 295, t: "AHAṀKĀRA (EGO)", s: "Individuation splits into 3 streams", c: "#38BDF8" },
      { x: 640, y: 445, t: "SĀTTVIKA", s: "Manas + 10 Indriyas", c: "#FDE68A" },
      { x: 840, y: 445, t: "RĀJASIKA", s: "Kinetic Energy Fuel", c: "#F97316" },
      { x: 1040, y: 445, t: "TĀMASA (BHŪTĀDI)", s: "5 Tanmātras → 5 Elements", c: "#A78BFA" }
    ];

    ctx.strokeStyle = "rgba(212,175,55,0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + 125, cy);
    ctx.lineTo(655, 185);
    ctx.moveTo(760, 215);
    ctx.lineTo(760, 268);
    ctx.moveTo(760, 325);
    ctx.lineTo(640, 415);
    ctx.moveTo(760, 325);
    ctx.lineTo(840, 415);
    ctx.moveTo(760, 325);
    ctx.lineTo(1040, 415);
    ctx.stroke();

    nodes.forEach((n) => {
      ctx.fillStyle = "rgba(11,13,32,0.88)";
      ctx.strokeStyle = n.c;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(n.x - 95, n.y - 26, 190, 52, 12);
      ctx.fill();
      ctx.stroke();
      drawCallout(n.x, n.y - 3, n.t, n.s, n.c, "center", treeAlpha);
    });
    ctx.restore();
  }

  // 08: Five Tanmatras Condensing into Five Mahabhutas + Pancikarana
  function renderScene8(local, t) {
    ctx.fillStyle = "#050713";
    ctx.fillRect(0, 0, W, H);
    drawStarfield(0.45, t);

    const elems = [
      { k: "01 · ĀKĀŚA", s: "Śabda (Sound)", q: "1 Quality · Space", c: "#A78BFA" },
      { k: "02 · VĀYU", s: "+ Sparśa (Touch)", q: "2 Qualities · Air", c: "#38BDF8" },
      { k: "03 · AGNI", s: "+ Rūpa (Form)", q: "3 Qualities · Fire", c: "#F59E0B" },
      { k: "04 · ĀPAS", s: "+ Rasa (Taste)", q: "4 Qualities · Water", c: "#2DD4BF" },
      { k: "05 · PṚTHVĪ", s: "+ Gandha (Smell)", q: "5 Qualities · Earth", c: "#D4AF37" }
    ];

    elems.forEach((el, idx) => {
      const reveal = easeOutCubic(clamp01(local * 1.45 - idx * 0.16));
      if (reveal <= 0.02) return;
      const ex = 165 + idx * 238;
      const ey = 320;
      const r = 74 * reveal;

      ctx.save();
      ctx.globalAlpha = reveal;
      const g = ctx.createRadialGradient(ex, ey, 4, ex, ey, r * 1.35);
      g.addColorStop(0, el.c);
      g.addColorStop(0.55, "rgba(17,19,43,0.4)");
      g.addColorStop(1, "rgba(5,5,10,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, ey, r * 1.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = el.c;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (idx === 0) ctx.arc(ex, ey, r * 0.72, 0, Math.PI * 2);
      else if (idx === 1) ctx.ellipse(ex, ey, r * 0.85, r * 0.4, Math.sin(t) * 0.25, 0, Math.PI * 2);
      else if (idx === 2) {
        ctx.moveTo(ex, ey - r * 0.7);
        ctx.lineTo(ex + r * 0.65, ey + r * 0.55);
        ctx.lineTo(ex - r * 0.65, ey + r * 0.55);
        ctx.closePath();
      } else if (idx === 3) {
        ctx.moveTo(ex, ey + r * 0.7);
        ctx.lineTo(ex + r * 0.65, ey - r * 0.55);
        ctx.lineTo(ex - r * 0.65, ey - r * 0.55);
        ctx.closePath();
      } else {
        ctx.rect(ex - r * 0.5, ey - r * 0.5, r, r);
      }
      ctx.stroke();

      if (idx < 4) {
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.beginPath();
        ctx.moveTo(ex + 82, ey);
        ctx.lineTo(ex + 150, ey);
        ctx.stroke();
      }

      drawCallout(ex, ey + 115, el.k, el.s, el.c, "center", reveal);
      drawCallout(ex, ey + 150, "", el.q, "#B5B8CC", "center", reveal);
      ctx.restore();
    });

    if (local > 0.66) {
      drawCallout(W * 0.5, 575, "PAÑCĪKARAṆA (QUINTUPLICATION)", "50% primary element + 12.5% of each other 4 → tangible physical matter", "#2DD4BF", "center", smoothstep(0.66, 0.8, local));
    }
  }

  // 09: Brahmanda Concentric Shells & 14 Lokas Architecture
  function renderScene9(local, t) {
    ctx.fillStyle = "#040612";
    ctx.fillRect(0, 0, W, H);
    drawStarfield(0.6, t);

    const cx = W * 0.37;
    const cy = H * 0.5;
    const shellColors = ["#D4AF37", "#2DD4BF", "#F59E0B", "#38BDF8", "#A78BFA", "#E87A90", "#FDE68A"];

    shellColors.forEach((col, i) => {
      const rx = 140 + i * 26;
      const ry = 100 + i * 20;
      ctx.save();
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.35 + (i === 6 ? 0.25 : 0);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    ctx.strokeStyle = "#FDE68A";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 230);
    ctx.lineTo(cx, cy + 230);
    ctx.stroke();

    ctx.fillStyle = "#0284C7";
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    const sunX = cx + Math.cos(t * 1.1) * 76;
    const sunY = cy + Math.sin(t * 1.1) * 28;
    ctx.fillStyle = "#FDE68A";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 8, 0, Math.PI * 2);
    ctx.fill();

    const lokas = [
      { n: "+7 Satya-loka (Brahmā)", c: "#FDE68A" },
      { n: "+6 Tapa-loka", c: "#FDE68A" },
      { n: "+5 Jana-loka", c: "#FDE68A" },
      { n: "+4 Mahar-loka", c: "#FDE68A" },
      { n: "+3 Svar-loka (Devas)", c: "#38BDF8" },
      { n: "+2 Bhuvar-loka", c: "#38BDF8" },
      { n: "+1 Bhū-loka (Earth)", c: "#2DD4BF" },
      { n: "-1 Atala", c: "#E87A90" },
      { n: "-2 Vitala", c: "#E87A90" },
      { n: "-3 Sutala", c: "#E87A90" },
      { n: "-4 Talātala", c: "#E87A90" },
      { n: "-5 Mahātala", c: "#A78BFA" },
      { n: "-6 Rasātala", c: "#A78BFA" },
      { n: "-7 Pātāla (Nāga-loka)", c: "#A78BFA" }
    ];

    const revealed = Math.ceil(easeOutCubic(local) * lokas.length);
    lokas.forEach((lk, idx) => {
      if (idx >= revealed) return;
      const ly = 118 + idx * 37;
      ctx.fillStyle = "rgba(11,13,32,0.82)";
      ctx.strokeStyle = lk.c;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(780, ly - 14, 340, 28, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lk.c;
      ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(lk.n, 798, ly + 4);
    });
  }

  // 10: Spiral Galaxy, Blazing Sun, Living Earth, Flora & Conscious Life
  function renderScene10(local, t) {
    ctx.fillStyle = "#040611";
    ctx.fillRect(0, 0, W, H);
    drawStarfield(0.9, t, t * 0.05);

    const cx = W * 0.5;
    const cy = H * 0.5;

    // Galaxy Arms
    ctx.save();
    ctx.translate(cx, cy);
    for (let arm = 0; arm < 2; arm++) {
      for (let i = 0; i < 56; i++) {
        const frac = i / 56;
        const ang = arm * Math.PI + frac * 4.4 + t * 0.25;
        const rad = 75 + frac * 300;
        ctx.fillStyle = i % 3 === 0 ? "#FDE68A" : "#38BDF8";
        ctx.globalAlpha = (1 - frac * 0.65) * 0.65;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.4, 1.8 + (1 - frac) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Orbiting Sun
    const sunX = cx - 220;
    const sunY = cy - 95;
    const sunG = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 55);
    sunG.addColorStop(0, "#FFFBEB");
    sunG.addColorStop(0.35, "#F59E0B");
    sunG.addColorStop(1, "rgba(245,158,11,0)");
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 55, 0, Math.PI * 2);
    ctx.fill();

    // Living Earth Orb + Sprouting Flora & Jiva aura
    const earthR = 45 + easeOutCubic(local) * 65;
    const eg = ctx.createRadialGradient(cx - earthR * 0.3, cy - earthR * 0.3, 4, cx, cy, earthR);
    eg.addColorStop(0, "#BAE6FD");
    eg.addColorStop(0.48, "#0284C7");
    eg.addColorStop(0.8, "#10B981");
    eg.addColorStop(1, "#064E3B");
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(cx, cy, earthR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5EEAD4";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rising Botanical / Life Ring around Earth
    if (local > 0.35) {
      const lifeP = smoothstep(0.35, 0.85, local);
      ctx.save();
      ctx.translate(cx, cy);
      for (let leaf = 0; leaf < 12; leaf++) {
        const ang = (leaf / 12) * Math.PI * 2 + t * 0.15;
        const lr = earthR + 14 * lifeP;
        ctx.fillStyle = leaf % 2 === 0 ? "#34D399" : "#FDE68A";
        ctx.globalAlpha = lifeP * 0.85;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * lr, Math.sin(ang) * lr, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawCallout(cx, cy + earthR + 40, "BHŪ-LOKA: EARTH → OṢADHAYAḤ (FLORA) → ANNAM → JĪVA", "Taittirīya Upaniṣad 2.1.1 · Biosphere Emergence", "#5EEAD4");
  }

  // 11: Kshirodakashayi Vishnu + Paramatma Inside Every Atom & Heart
  function renderScene11(local, t) {
    ctx.fillStyle = "#050715";
    ctx.fillRect(0, 0, W, H);
    drawStarfield(0.55, t);

    const lx = W * 0.31;
    const rx = W * 0.69;
    const cy = H * 0.5;

    for (let o = 0; o < 3; o++) {
      ctx.save();
      ctx.translate(lx, cy);
      ctx.rotate((o * Math.PI) / 3 + t * 0.4);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 145, 52, 0, 0, Math.PI * 2);
      ctx.stroke();
      const eAng = t * (2.5 + o * 0.5);
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath();
      ctx.arc(Math.cos(eAng) * 145, Math.sin(eAng) * 52, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const nuc = ctx.createRadialGradient(lx, cy, 2, lx, cy, 36);
    nuc.addColorStop(0, "#FFFBEB");
    nuc.addColorStop(0.5, "#D4AF37");
    nuc.addColorStop(1, "rgba(212,175,55,0)");
    ctx.fillStyle = nuc;
    ctx.beginPath();
    ctx.arc(lx, cy, 36, 0, Math.PI * 2);
    ctx.fill();
    drawCallout(lx, cy + 185, "AṆḌĀNTARA-PARAMĀṆU", "Present inside every atom (Brahma-saṁhitā 5.35)", "#38BDF8");

    ctx.save();
    ctx.translate(rx, cy);
    for (let p = 0; p < 8; p++) {
      ctx.save();
      ctx.rotate((p * Math.PI) / 4 + Math.sin(t) * 0.05);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-22, -62, 0, -108);
      ctx.quadraticCurveTo(22, -62, 0, 0);
      ctx.fillStyle = p % 2 === 0 ? "rgba(232,122,144,0.45)" : "rgba(212,175,55,0.4)";
      ctx.fill();
      ctx.strokeStyle = "#F9A8D4";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    const hGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    hGlow.addColorStop(0, "#FFFFFF");
    hGlow.addColorStop(0.45, "#FDE68A");
    hGlow.addColorStop(1, "rgba(253,230,138,0)");
    ctx.fillStyle = hGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawCallout(rx, cy + 185, "KṢĪRODAKAŚĀYĪ · PARAMĀTMĀ", "Witness within every living heart", "#E87A90");
    drawCallout(W * 0.5, 130, "STHITI (SUSTENANCE) FROM THE OCEAN OF MILK", "Simultaneous micro & macro presence", "#FDE68A");
  }

  // 12: Proportional 4-Yuga Kalachakra & Trimurti -> Reverse Dissolution into Scene 01's Bindu
  function renderScene12(local, t) {
    ctx.fillStyle = "#04050C";
    ctx.fillRect(0, 0, W, H);
    const cx = W * 0.5;
    const cy = H * 0.5;

    if (local < 0.48) {
      const p = local / 0.48;
      drawStarfield(0.75, t);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.28);

      // Proportional 4:3:2:1 Yuga Arcs (Satya, Treta, Dvapara, Kali)
      const yugaArcs = [
        { span: Math.PI * 0.8, col: "#FDE68A" },
        { span: Math.PI * 0.6, col: "#38BDF8" },
        { span: Math.PI * 0.4, col: "#E87A90" },
        { span: Math.PI * 0.2, col: "#8B5CF6" }
      ];
      let aStart = 0;
      yugaArcs.forEach((y) => {
        ctx.strokeStyle = y.col;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 200, aStart + 0.03, aStart + y.span - 0.03);
        ctx.stroke();
        aStart += y.span;
      });

      // Inner Trimurti Triangle
      ctx.strokeStyle = "rgba(212, 175, 55, 0.7)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -142);
      ctx.lineTo(123, 71);
      ctx.lineTo(-123, 71);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      drawCallout(cx, cy - 10, "1 KALPA = 4.32 BILLION YRS", "1,000 Mahāyugas · 14 Manvantaras", "#FDE68A");
      drawCallout(cx, cy + 30, "100 BRAHMA YRS = 311.04 TRILLION YRS", "Brahmā (Sṛṣṭi) · Viṣṇu (Sthiti) · Śiva (Saṃhāra)", "#38BDF8");
      if (p > 0.42) {
        drawCallout(cx, cy + 240, "APPROACHING PRĀKṚTIKA PRALAYA...", "Grand Elemental Dissolution", "#E87A90", "center", smoothstep(0.42, 0.75, p));
      }
    } else {
      const p = easeInOut((local - 0.48) / 0.52);
      const shrink = 1 - p * 0.92;
      drawStarfield(0.85 * (1 - p), t, p * 2.6);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(shrink, shrink);
      ctx.rotate(t * 0.5 + p * 2.5);
      ctx.strokeStyle = "#D4AF37";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 200, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const binduR = 22 + (1 - p) * 14;
      const bg = ctx.createRadialGradient(cx, cy, 1, cx, cy, binduR * 4.2);
      bg.addColorStop(0, "rgba(255, 251, 235, 0.96)");
      bg.addColorStop(0.22, "#D4AF37");
      bg.addColorStop(1, "rgba(4, 5, 12, 0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, binduR * 4.2, 0, Math.PI * 2);
      ctx.fill();

      const endTextFade = 1 - smoothstep(0.88, 1.0, local);
      drawCallout(
        cx,
        cy + 145,
        "PRALAYA: PṚTHVĪ → ĀPAS → AGNI → VĀYU → ĀKĀŚA → MAHAT → PRAKṚTI",
        "Mahā-Viṣṇu inhales—awaiting the next cosmic dawn (Big Bounce)",
        "#FDE68A",
        "center",
        endTextFade
      );
    }
  }

  const RENDERERS = [
    renderScene1,
    renderScene2,
    renderScene3,
    renderScene4,
    renderScene5,
    renderScene6,
    renderScene7,
    renderScene8,
    renderScene9,
    renderScene10,
    renderScene11,
    renderScene12
  ];

  // Camera-matched bridged transitions skip overlapping crossfade (zero ghosting!)
  const BRIDGED_PAIRS = new Set(["1->2", "4->5", "11->0"]);

  function renderInto(targetCtx, fn, local, timeSec) {
    ctx = targetCtx;
    fn(local, timeSec);
  }

  function drawFrame(timeSec) {
    if (!mainCtx) return;
    const { index, scene, local } = getSceneAt(currentTime);
    const fn = RENDERERS[index] || renderScene1;

    const timeLeft = scene.end - currentTime;
    const nextIdx = (index + 1) % RENDERERS.length;
    const isBridged = BRIDGED_PAIRS.has(`${index}->${nextIdx}`);

    // 1. Render primary scene cleanly to main canvas
    mainCtx.globalAlpha = 1;
    renderInto(mainCtx, fn, local, timeSec);

    // 2. Optical cross-dissolve via offscreen buffer (zero alpha clobbering!)
    if (timeLeft < CROSSFADE_SEC && !waitingForNarration && !isBridged && offCtx) {
      const blend = smoothstep(0, 1, 1 - timeLeft / CROSSFADE_SEC);
      if (blend > 0.01) {
        const nextFn = RENDERERS[nextIdx];
        if (nextFn) {
          offCtx.globalAlpha = 1;
          renderInto(offCtx, nextFn, blend * 0.05, timeSec);
          mainCtx.save();
          mainCtx.globalAlpha = blend;
          mainCtx.drawImage(offCanvas, 0, 0);
          mainCtx.restore();
        }
      }
    }

    ctx = mainCtx;

    // 3. Soft vignette
    const vig = mainCtx.createRadialGradient(W * 0.5, H * 0.5, W * 0.28, W * 0.5, H * 0.5, W * 0.68);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(3,4,10,0.48)");
    mainCtx.fillStyle = vig;
    mainCtx.fillRect(0, 0, W, H);

    // 4. Smoothly fading top-left chapter watermark
    const titleFade =
      smoothstep(0.0, 0.05, local) *
      (1 - (waitingForNarration ? 0 : smoothstep(0.93, 1.0, local)));
    mainCtx.save();
    mainCtx.globalAlpha = titleFade;
    mainCtx.fillStyle = "rgba(243, 224, 157, 0.92)";
    mainCtx.font = "600 14px Cinzel, serif";
    mainCtx.textAlign = "left";
    mainCtx.fillText(`CH ${scene.chapter} · ${scene.title.toUpperCase()}`, 32, 38);
    mainCtx.fillStyle = "rgba(56, 189, 248, 0.92)";
    mainCtx.font = "500 12.5px 'Plus Jakarta Sans', sans-serif";
    mainCtx.fillText(`${scene.verseRef}  |  ${scene.parallel}`, 32, 58);
    mainCtx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrameTs) * 0.001);
    lastFrameTs = now;

    if (isOpen) {
      let info = getSceneAt(currentTime);

      if (isPlaying) {
        if (voiceEnabled && info.index !== lastSpokenIdx) {
          lastSpokenIdx = info.index;
          speakScene(info.index);
        }

        if (
          isUtteranceActive &&
          "speechSynthesis" in window &&
          !window.speechSynthesis.speaking &&
          now - utteranceStartedAt > 1200
        ) {
          isUtteranceActive = false;
          utteranceEndedAt = now;
        }
        if (isUtteranceActive && now - utteranceStartedAt > 46000) {
          isUtteranceActive = false;
          utteranceEndedAt = now;
        }

        const nextTime = currentTime + dt * playbackSpeed;
        const nextIdx = (info.index + 1) % RENDERERS.length;
        const isBridged = BRIDGED_PAIRS.has(`${info.index}->${nextIdx}`);
        const holdPoint = isBridged ? info.scene.end - 0.08 : info.scene.end - CROSSFADE_SEC - 0.04;

        if (voiceEnabled && currentTime <= holdPoint + 0.05 && nextTime >= holdPoint) {
          const stillSpeaking =
            isUtteranceActive ||
            ("speechSynthesis" in window && window.speechSynthesis.speaking);
          const inBreathPause =
            !stillSpeaking && utteranceEndedAt > 0 && now - utteranceEndedAt < 350;

          if (stillSpeaking || inBreathPause) {
            // Hold cleanly BEFORE crossfade begins so Scene N+1 never peeks and snaps back!
            waitingForNarration = true;
            currentTime = Math.min(currentTime, holdPoint);
          } else {
            waitingForNarration = false;
            currentTime = nextTime;
          }
        } else if (voiceEnabled && nextTime >= info.scene.end - 0.04) {
          // Fallback if user scrubbed past holdPoint while speech was still playing
          const stillSpeaking =
            isUtteranceActive ||
            ("speechSynthesis" in window && window.speechSynthesis.speaking);
          if (stillSpeaking) {
            waitingForNarration = true;
            currentTime = info.scene.end - 0.04;
          } else {
            waitingForNarration = false;
            currentTime = nextTime;
          }
        } else {
          waitingForNarration = false;
          currentTime = nextTime;
        }

        if (currentTime >= totalDuration) {
          currentTime = 0;
          lastSpokenIdx = -1;
          cancelSpeech();
          if (isRecording) stopRecording();
        }
        info = getSceneAt(currentTime);
      }

      drawFrame(now * 0.001);
      if (onTickCallback) {
        onTickCallback({
          currentTime,
          totalDuration,
          isPlaying,
          voiceEnabled,
          waitingForNarration,
          isSpeaking: isUtteranceActive,
          ...info
        });
      }
      rafId = requestAnimationFrame(loop);
    }
  }

  function startRecording(onStateChange) {
    if (!canvas || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      alert("Video recording requires a modern desktop browser supporting canvas.captureStream and MediaRecorder.");
      return;
    }
    recordedChunks = [];
    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    mediaRecorder = new MediaRecorder(stream, { mimeType: mime });
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      isRecording = false;
      if (onStateChange) onStateChange(false);
      if (!recordedChunks.length) return;
      const blob = new Blob(recordedChunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Brahmanda_Creation_Documentary.webm";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    };

    currentTime = 0;
    lastSpokenIdx = -1;
    isPlaying = true;
    isRecording = true;
    mediaRecorder.start(250);
    if (onStateChange) onStateChange(true);
  }

  function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
  }

  return {
    init(canvasEl, overlay, tickCb) {
      canvas = canvasEl;
      overlayEl = overlay;
      onTickCallback = tickCb;
      if (canvas) {
        canvas.width = W;
        canvas.height = H;
        mainCtx = canvas.getContext("2d");
        ctx = mainCtx;
        offCanvas = document.createElement("canvas");
        offCanvas.width = W;
        offCanvas.height = H;
        offCtx = offCanvas.getContext("2d");
      }
      resolveLockedVoice();
    },
    open(startIndex = 0) {
      if (!overlayEl) return;
      resolveLockedVoice();
      isOpen = true;
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      overlayEl.classList.add("is-open");
      overlayEl.setAttribute("aria-hidden", "false");
      if (timeline[startIndex]) currentTime = timeline[startIndex].start;
      lastSpokenIdx = -1;
      isPlaying = true;
      lastFrameTs = performance.now();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    close() {
      isOpen = false;
      isPlaying = false;
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      if (isRecording) stopRecording();
      cancelSpeech();
      if (rafId) cancelAnimationFrame(rafId);
      if (overlayEl) {
        overlayEl.classList.remove("is-open");
        overlayEl.setAttribute("aria-hidden", "true");
      }
    },
    togglePlay() {
      isPlaying = !isPlaying;
      if (!isPlaying) {
        if ("speechSynthesis" in window && window.speechSynthesis.speaking) {
          window.speechSynthesis.pause();
        }
      } else {
        if ("speechSynthesis" in window && window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        } else if (voiceEnabled && !isUtteranceActive) {
          const { index } = getSceneAt(currentTime);
          lastSpokenIdx = index;
          speakScene(index);
        }
      }
      return isPlaying;
    },
    seekToTime(sec) {
      currentTime = Math.max(0, Math.min(totalDuration - 0.01, sec));
      lastSpokenIdx = -1;
      cancelSpeech();
    },
    jumpToChapter(idx) {
      if (!timeline[idx]) return;
      currentTime = timeline[idx].start;
      lastSpokenIdx = idx;
      cancelSpeech();
      if (isPlaying && voiceEnabled) speakScene(idx);
    },
    stepChapter(delta) {
      const { index } = getSceneAt(currentTime);
      const next = Math.max(0, Math.min(timeline.length - 1, index + delta));
      this.jumpToChapter(next);
    },
    setSpeed(s) {
      playbackSpeed = s;
      if (voiceEnabled && isPlaying && isUtteranceActive) {
        const { index } = getSceneAt(currentTime);
        lastSpokenIdx = index;
        speakScene(index);
      }
    },
    toggleVoice() {
      voiceEnabled = !voiceEnabled;
      if (!voiceEnabled) {
        cancelSpeech();
      } else if (isPlaying) {
        const { index } = getSceneAt(currentTime);
        lastSpokenIdx = index;
        speakScene(index);
      }
      return voiceEnabled;
    },
    toggleRecord(onStateChange) {
      if (isRecording) stopRecording();
      else startRecording(onStateChange);
    },
    getTimeline() {
      return timeline;
    },
    getTotalDuration() {
      return totalDuration;
    },
    getLockedVoiceName() {
      const v = resolveLockedVoice();
      return v ? `${v.name} (${v.lang})` : "Browser Default";
    },
    getAvailableVoices() {
      if (!("speechSynthesis" in window)) return [];
      const voices = window.speechSynthesis.getVoices() || [];
      return voices.filter((v) => /^en/i.test(v.lang));
    },
    getSelectedVoiceURI() {
      const v = resolveLockedVoice();
      return v ? v.voiceURI : "";
    },
    setVoiceByURI(uri) {
      if (!("speechSynthesis" in window)) return;
      const voices = window.speechSynthesis.getVoices() || [];
      const found = voices.find((v) => v.voiceURI === uri);
      if (found) {
        lockedVoice = found;
        if (voiceEnabled && isPlaying) {
          const { index } = getSceneAt(currentTime);
          lastSpokenIdx = index;
          speakScene(index);
        }
      }
    }
  };
})();
