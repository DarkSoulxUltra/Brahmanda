/**
 * Brahmanda — Interactive Choreography, Stage Visualizations & Scriptural Drawer
 */

(function () {
  const DATA = window.BRAHMANDA_DATA;
  if (!DATA) return;

  const stages = Array.from(document.querySelectorAll(".stage"));
  const railItems = Array.from(document.querySelectorAll(".stage-rail__item"));
  const topScrollFill = document.getElementById("top-scroll-fill");

  // Stage 4 scroll-driven lotus elements
  const lotusStalk = document.getElementById("lotus-stalk");
  const lotusPetals = Array.from(document.querySelectorAll(".lotus-petal"));
  const brahmaAura = document.getElementById("brahma-aura");

  // Drawer DOM
  const drawerBackdrop = document.getElementById("drawer-backdrop");
  const drawerPanel = document.getElementById("drawer-panel");
  const drawerKicker = document.getElementById("drawer-kicker");
  const drawerTitle = document.getElementById("drawer-title");
  const drawerTabs = document.getElementById("drawer-tabs");
  const drawerBody = document.getElementById("drawer-body");
  const drawerClose = document.getElementById("drawer-close");

  let activeStageIdx = 0;

  /* ------------------------------------------------------------------------
     1. Scroll Choreography & IntersectionObserver
     ------------------------------------------------------------------------ */
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
        }
      });
    },
    { threshold: 0.16 }
  );
  stages.forEach((s) => observer.observe(s));

  function updateScrollState() {
    const scrollY = window.scrollY;
    const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.max(0, Math.min(1, scrollY / docHeight));

    if (topScrollFill) {
      topScrollFill.style.width = (pct * 100).toFixed(2) + "%";
    }

    // Continuous stage progress 0.0 -> 6.0 based on viewport center
    const centerY = scrollY + window.innerHeight * 0.5;
    let progress = 0;
    for (let i = 0; i < stages.length - 1; i++) {
      const topA = stages[i].offsetTop + stages[i].offsetHeight * 0.5;
      const topB = stages[i + 1].offsetTop + stages[i + 1].offsetHeight * 0.5;
      if (centerY >= topA && centerY <= topB) {
        progress = i + (centerY - topA) / Math.max(1, topB - topA);
        break;
      } else if (centerY > topB) {
        progress = i + 1;
      }
    }

    if (window.BrahmandaCanvas) {
      window.BrahmandaCanvas.setProgress(progress);
    }

    const nearestIdx = Math.max(0, Math.min(6, Math.round(progress)));
    if (nearestIdx !== activeStageIdx) {
      activeStageIdx = nearestIdx;
      railItems.forEach((item, idx) => {
        item.classList.toggle("is-active", idx === activeStageIdx);
      });
      if (window.BrahmandaAudio) {
        window.BrahmandaAudio.setStage(activeStageIdx);
      }
    }

    // Stage 4 Scroll-Driven Sahasrara Lotus Bloom
    const stage4 = stages[3];
    if (stage4 && lotusPetals.length) {
      const s4Start = stage4.offsetTop - window.innerHeight * 0.7;
      const s4End = stage4.offsetTop + stage4.offsetHeight * 0.25;
      const bloom = Math.max(0, Math.min(1, (scrollY - s4Start) / Math.max(1, s4End - s4Start)));

      if (lotusStalk) {
        lotusStalk.style.strokeDashoffset = String(Math.round(160 * (1 - bloom)));
      }
      if (brahmaAura) {
        brahmaAura.style.opacity = String(0.25 + bloom * 0.75);
      }
      lotusPetals.forEach((petal) => {
        const targetAngle = Number(petal.getAttribute("data-open") || 0);
        const angle = targetAngle * bloom;
        const scale = 0.65 + bloom * 0.35;
        petal.style.transform = `rotate(${angle.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      });
    }
  }

  let scrollTicking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(() => {
          updateScrollState();
          scrollTicking = false;
        });
      }
    },
    { passive: true }
  );
  window.addEventListener("resize", updateScrollState, { passive: true });
  updateScrollState();

  /* ------------------------------------------------------------------------
     2. Navigation & Audio Controls
     ------------------------------------------------------------------------ */
  function jumpToSection(id) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  railItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      jumpToSection(btn.getAttribute("data-target"));
    });
  });

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      jumpToSection(btn.getAttribute("data-jump"));
    });
  });

  const btnReturnVoid = document.getElementById("btn-return-void");
  if (btnReturnVoid) {
    btnReturnVoid.addEventListener("click", () => {
      if (window.BrahmandaAudio && window.BrahmandaAudio.isActive()) {
        window.BrahmandaAudio.pulseOmTone(1);
      }
      jumpToSection("stage-1");
    });
  }

  const btnAudio = document.getElementById("btn-audio");
  const audioLabel = document.getElementById("audio-label");
  if (btnAudio && window.BrahmandaAudio) {
    btnAudio.addEventListener("click", () => {
      const playing = window.BrahmandaAudio.toggle();
      btnAudio.classList.toggle("pill-btn--active", playing);
      btnAudio.setAttribute("aria-pressed", String(playing));
      if (audioLabel) {
        audioLabel.textContent = playing ? "Oṃ Drone Active" : "Oṃ Soundscape";
      }
      if (playing) {
        window.BrahmandaAudio.setStage(activeStageIdx);
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. Stage 3: Mandukya Om Matra Interactive Selector
     ------------------------------------------------------------------------ */
  const MATRA_INFO = {
    a: {
      scale: 1.06,
      mult: 1.0,
      text: "<strong>A-kāra · Vaiśvānara (Waking · Jāgrat):</strong> Outwardly cognitive consciousness experiencing the gross physical universe."
    },
    u: {
      scale: 1.12,
      mult: 1.25,
      text: "<strong>U-kāra · Hiraṇyagarbha / Taijasa (Dream · Svapna):</strong> Inwardly radiant subtle consciousness shaping mental and astral worlds."
    },
    m: {
      scale: 0.98,
      mult: 1.5,
      text: "<strong>Ma-kāra · Īśvara / Prājña (Deep Sleep · Suṣupti):</strong> Unified, undifferentiated causal awareness where multiplicity merges in stillness."
    },
    turiya: {
      scale: 1.0,
      mult: 2.0,
      text: "<strong>Turīya · The Fourth (Silence Beyond Sound):</strong> Non-dual, peaceful, auspicious (<em>śāntam śivam advaitam</em>) witness underlying A, U, and M."
    }
  };

  const omGlyph = document.getElementById("om-glyph");
  const omReadout = document.getElementById("om-readout");
  document.querySelectorAll(".om-syllable-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".om-syllable-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const info = MATRA_INFO[btn.getAttribute("data-matra")];
      if (info && omReadout) {
        omReadout.innerHTML = info.text;
      }
      if (omGlyph && info) {
        omGlyph.style.transform = `scale(${info.scale})`;
        setTimeout(() => {
          omGlyph.style.transform = "scale(1)";
        }, 420);
      }
      if (window.BrahmandaAudio && window.BrahmandaAudio.isActive() && info) {
        window.BrahmandaAudio.pulseOmTone(info.mult);
      }
    });
  });

  /* ------------------------------------------------------------------------
     4. Stage 5: Samkhya Three Gunas Triangle & Kshobha Slider
     ------------------------------------------------------------------------ */
  const gunaDetailBox = document.getElementById("guna-detail-box");
  const gunaPills = Array.from(document.querySelectorAll(".guna-pill"));
  const gunaNodes = Array.from(document.querySelectorAll(".guna-node"));
  const kshobhaSlider = document.getElementById("kshobha-slider");
  const kshobhaReadout = document.getElementById("kshobha-readout");
  const kshobhaLabel = document.getElementById("kshobha-label");
  const gunaTriangle = document.getElementById("guna-triangle");
  const purushaCore = document.getElementById("purusha-core");

  function selectGuna(key) {
    const g = DATA.gunas[key];
    if (!g) return;
    gunaPills.forEach((p) => p.classList.toggle("is-active", p.getAttribute("data-guna") === key));
    if (gunaDetailBox) {
      gunaDetailBox.innerHTML = `
        <h4 style="color:${g.color}">${g.name} (${g.sanskrit}) — ${g.essence}</h4>
        <p style="margin:0 0 0.45rem;">${g.karika}</p>
        <p style="margin:0; font-size:0.8rem; color:var(--cyan);"><strong>Cosmic Role:</strong> ${g.cosmicRole}</p>
      `;
    }
  }

  gunaPills.forEach((p) =>
    p.addEventListener("click", () => selectGuna(p.getAttribute("data-guna")))
  );
  gunaNodes.forEach((n) => {
    n.addEventListener("mouseenter", () => selectGuna(n.getAttribute("data-guna")));
    n.addEventListener("click", () => selectGuna(n.getAttribute("data-guna")));
  });

  if (kshobhaSlider) {
    kshobhaSlider.addEventListener("input", () => {
      const v = Number(kshobhaSlider.value);
      let phaseText = "Sāmyāvasthā · Pure Equilibrium (Unmanifest Prakṛti)";
      let shortText = "Equilibrium";
      if (v > 5 && v <= 35) {
        phaseText = `${v}% · Puruṣa Proximity → Mahat (Buddhi) Awakens`;
        shortText = "Mahat";
      } else if (v > 35 && v <= 70) {
        phaseText = `${v}% · Ahaṃkāra Trifurcates → Mind, Senses & Tanmātras`;
        shortText = "Ahaṃkāra";
      } else if (v > 70) {
        phaseText = `${v}% · Full Evolution → 25 Tattvas & Physical Cosmos`;
        shortText = "25 Tattvas";
      }

      if (kshobhaReadout) kshobhaReadout.textContent = phaseText;
      if (kshobhaLabel) kshobhaLabel.textContent = shortText;

      if (gunaTriangle) {
        const shift = (v / 100) * 18;
        const p1 = `180,${44 - shift * 0.4}`;
        const p2 = `${294 + shift * 0.6},${232 + shift * 0.2}`;
        const p3 = `${66 - shift * 0.5},${232 - shift * 0.3}`;
        gunaTriangle.setAttribute("points", `${p1} ${p2} ${p3}`);
        gunaTriangle.setAttribute("stroke-opacity", String(0.45 + (v / 100) * 0.5));
      }
      if (purushaCore) {
        purushaCore.setAttribute("r", String(22 + (v / 100) * 10));
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. Stage 6: Pancha Mahabhutas Inspector
     ------------------------------------------------------------------------ */
  const elementCards = Array.from(document.querySelectorAll(".element-card"));
  const elemInspTitle = document.getElementById("elem-insp-title");
  const elemInspDesc = document.getElementById("elem-insp-desc");
  const elemInspQualities = document.getElementById("elem-insp-qualities");

  function selectElement(key) {
    const el = DATA.elements.find((e) => e.key === key);
    if (!el) return;
    elementCards.forEach((c) => c.classList.toggle("is-selected", c.getAttribute("data-element") === key));
    if (elemInspTitle) {
      elemInspTitle.textContent = `${el.order} · ${el.name} (${el.sanskrit}) — ${el.english}`;
    }
    if (elemInspDesc) {
      elemInspDesc.textContent = `${el.desc} Subtle seed (Tanmātra): ${el.tanmatra}.`;
    }
    if (elemInspQualities) {
      elemInspQualities.innerHTML = el.qualities
        .map((q) => `<span class="quality-chip">${q}</span>`)
        .join("");
    }
  }

  elementCards.forEach((card) => {
    card.addEventListener("click", () => selectElement(card.getAttribute("data-element")));
  });

  /* ------------------------------------------------------------------------
     6. Stage 7: Yuga Legend Selector
     ------------------------------------------------------------------------ */
  const yugaChips = Array.from(document.querySelectorAll(".yuga-chip"));
  const yugaReadout = document.getElementById("yuga-readout");
  yugaChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      yugaChips.forEach((c) => c.classList.remove("is-active"));
      chip.classList.add("is-active");
      const idx = Number(chip.getAttribute("data-yuga"));
      const y = DATA.yugas[idx];
      if (y && yugaReadout) {
        yugaReadout.innerHTML = `<strong style="color:${y.color}">${y.name} (${y.sanskrit}):</strong> ${y.desc}`;
      }
    });
  });

  /* ------------------------------------------------------------------------
     7. Scriptural & Cosmology Slide-Over Drawer
     ------------------------------------------------------------------------ */
  function openDrawer() {
    drawerBackdrop.classList.add("is-open");
    drawerPanel.classList.add("is-open");
    drawerBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeDrawer() {
    drawerBackdrop.classList.remove("is-open");
    drawerPanel.classList.remove("is-open");
    drawerBackdrop.setAttribute("aria-hidden", "true");
  }

  drawerClose.addEventListener("click", closeDrawer);
  drawerBackdrop.addEventListener("click", closeDrawer);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
  });

  function renderTermView(termKey) {
    const entry = DATA.glossary[termKey];
    const allKeys = Object.keys(DATA.glossary);
    const activeKey = entry ? termKey : allKeys[0];
    const item = DATA.glossary[activeKey];

    drawerKicker.textContent = `Sanskrit Lexicon · ${item.tradition}`;
    drawerTitle.textContent = `${activeKey} (${item.devanagari})`;

    drawerTabs.innerHTML = `
      <button type="button" class="drawer-tab is-active" data-dtab="term">Term Definition</button>
      <button type="button" class="drawer-tab" data-dtab="nasadiya">Nāsadīya Sūkta (7 Verses)</button>
      <button type="button" class="drawer-tab" data-dtab="tattvas">25 Tattvas</button>
      <button type="button" class="drawer-tab" data-dtab="lokas">14 Lokas</button>
      <button type="button" class="drawer-tab" data-dtab="pralaya">4 Pralayas</button>
    `;

    function drawTermBody() {
      drawerBody.innerHTML = `
        <div class="verse-card" style="margin-top:0;">
          <div class="verse-card__deva" style="font-size:1.55rem;">${item.devanagari}</div>
          <div class="verse-card__iast">IAST: ${item.iast}</div>
          <p class="verse-card__translation" style="margin-top:0.5rem;">${item.meaning}</p>
          <div class="verse-card__cite">Etymology: ${item.etymology}</div>
          <div class="verse-card__cite" style="margin-top:0.35rem; color:var(--cyan);">Sources: ${item.citation}</div>
        </div>
        <div class="drawer-section">
          <h4>Browse All Sacred Terms</h4>
          <div class="glossary-grid">
            ${allKeys
              .map(
                (k) =>
                  `<button type="button" class="glossary-pill ${k === activeKey ? "is-active" : ""}" data-pick-term="${k}">${k}</button>`
              )
              .join("")}
          </div>
        </div>
      `;
      drawerBody.querySelectorAll("[data-pick-term]").forEach((b) => {
        b.addEventListener("click", () => renderTermView(b.getAttribute("data-pick-term")));
      });
    }

    drawTermBody();
    attachArchiveTabListeners(() => drawTermBody());
    openDrawer();
  }

  function renderNasadiyaHtml() {
    const verses = DATA.stages[0].deepDive.fullNasadiya;
    return `
      <div class="drawer-section">
        <h4>Rig Veda 10.129 — Complete Nāsadīya Sūkta (Verses 1–7)</h4>
        <p>Seer: <em>Prajāpati Parameṣṭhin</em> · Meter: <em>Triṣṭubh</em></p>
        ${verses
          .map(
            (v) => `
          <div class="verse-card">
            <div class="verse-card__cite" style="color:var(--gold); margin-bottom:0.35rem;">Verse ${v.v}</div>
            <p class="verse-card__deva">${v.devanagari}</p>
            <p class="verse-card__iast">${v.iast}</p>
            <p class="verse-card__translation">${v.en}</p>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  function renderTattvasHtml() {
    return `
      <div class="drawer-section">
        <h4>Sāṃkhya Kārikā — The 25 Principles of Reality (Tattvas)</h4>
        <p>Rooted in Īśvarakṛṣṇa's Sāṃkhya Kārikā: Puruṣa (witness), Prakṛti (root nature), 7 cause-effects, and 16 pure effects.</p>
        ${DATA.tattvas
          .map(
            (t) => `
          <div class="tattva-row">
            <span class="tattva-num">#${t.id}</span>
            <div>
              <strong style="color:var(--gold-soft);">${t.name}</strong>
              <span style="font-family:var(--font-deva); color:var(--cyan); margin-left:0.4rem;">${t.sanskrit}</span>
              <div style="font-size:0.74rem; color:var(--lotus);">${t.group}</div>
              <div style="font-size:0.84rem; margin-top:0.2rem;">${t.desc}</div>
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  function renderLokasHtml() {
    return `
      <div class="drawer-section">
        <h4>The 14 Lokas (Vertical Cosmography of the Brahmāṇḍa)</h4>
        <p>Seven ascending planes of light (<em>Ūrdhva Lokas</em>) above and seven subterranean planes (<em>Adho Lokas</em>) below.</p>
        ${DATA.lokas.upper
          .map(
            (l) => `
          <div class="loka-row">
            <span class="tattva-num">+${l.rank}</span>
            <div>
              <strong style="color:var(--gold-soft);">${l.name}</strong>
              <span style="font-family:var(--font-deva); color:var(--cyan); margin-left:0.4rem;">${l.sanskrit}</span>
              <div style="font-size:0.84rem;">${l.desc}</div>
            </div>
          </div>`
          )
          .join("")}
        <div class="loka-divider">▼ Subterranean Realms (Adho Lokas / Pātāla) ▼</div>
        ${DATA.lokas.lower
          .map(
            (l) => `
          <div class="loka-row">
            <span class="tattva-num" style="color:var(--lotus);">${l.rank}</span>
            <div>
              <strong style="color:var(--gold-soft);">${l.name}</strong>
              <span style="font-family:var(--font-deva); color:var(--lotus); margin-left:0.4rem;">${l.sanskrit}</span>
              <div style="font-size:0.84rem;">${l.desc}</div>
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  function renderPralayaHtml() {
    return `
      <div class="drawer-section">
        <h4>Cosmic Time Scales (Viṣṇu &amp; Bhāgavata Purāṇa)</h4>
        <div class="verse-card" style="margin-top:0.5rem;">
          <p style="margin:0 0 0.4rem;"><strong style="color:var(--gold-soft);">1 Mahāyuga:</strong> 4,320,000 human years (Satya 1.728M + Tretā 1.296M + Dvāpara 864K + Kali 432K)</p>
          <p style="margin:0 0 0.4rem;"><strong style="color:var(--gold-soft);">1 Kalpa (Day of Brahmā):</strong> 1,000 Mahāyugas = 4.32 Billion years (14 Manvantaras)</p>
          <p style="margin:0;"><strong style="color:var(--gold-soft);">100 Brahma Years (Mahākalpa):</strong> 311.04 Trillion human years</p>
        </div>
        <h4 style="margin-top:1.25rem;">Four Types of Pralaya (Dissolution)</h4>
        ${DATA.pralayas
          .map(
            (p) => `
          <div class="tattva-row">
            <span class="tattva-num" style="min-width:84px; font-family:var(--font-deva);">${p.sanskrit}</span>
            <div>
              <strong style="color:var(--gold-soft);">${p.name}</strong>
              <div style="font-size:0.75rem; color:var(--cyan);">${p.scale}</div>
              <div style="font-size:0.84rem; margin-top:0.2rem;">${p.desc}</div>
            </div>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  function attachArchiveTabListeners(onDefaultTab) {
    drawerTabs.querySelectorAll(".drawer-tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        drawerTabs.querySelectorAll(".drawer-tab").forEach((b) => b.classList.remove("is-active"));
        tabBtn.classList.add("is-active");
        const key = tabBtn.getAttribute("data-dtab");
        if (key === "nasadiya") drawerBody.innerHTML = renderNasadiyaHtml();
        else if (key === "tattvas") drawerBody.innerHTML = renderTattvasHtml();
        else if (key === "lokas") drawerBody.innerHTML = renderLokasHtml();
        else if (key === "pralaya") drawerBody.innerHTML = renderPralayaHtml();
        else if (onDefaultTab) onDefaultTab(key);
      });
    });
  }

  function renderStageExplore(stageId, initialTab = "overview") {
    const stage = DATA.stages.find((s) => s.id === stageId) || DATA.stages[0];
    drawerKicker.textContent = `Stage 0${stage.number} · ${stage.iast}`;
    drawerTitle.textContent = stage.englishTitle;

    const tabs = [
      { id: "overview", label: "Overview & Verses" },
      { id: "traditions", label: "Vedic vs. Purāṇic" }
    ];
    if (stage.id === "stage-1") tabs.push({ id: "nasadiya", label: "Full 7-Verse Hymn" });
    if (stage.id === "stage-5") tabs.push({ id: "tattvas", label: "25 Tattvas" });
    if (stage.id === "stage-6") tabs.push({ id: "lokas", label: "14 Lokas" });
    if (stage.id === "stage-7") tabs.push({ id: "pralaya", label: "4 Pralayas & Time" });

    drawerTabs.innerHTML = tabs
      .map(
        (t) =>
          `<button type="button" class="drawer-tab ${t.id === initialTab ? "is-active" : ""}" data-dtab="${t.id}">${t.label}</button>`
      )
      .join("");

    let transEdition = "griffith";

    function drawStageTab(tabKey) {
      if (tabKey === "nasadiya") {
        drawerBody.innerHTML = renderNasadiyaHtml();
        return;
      }
      if (tabKey === "tattvas") {
        drawerBody.innerHTML = renderTattvasHtml();
        return;
      }
      if (tabKey === "lokas") {
        drawerBody.innerHTML = renderLokasHtml();
        return;
      }
      if (tabKey === "pralaya") {
        drawerBody.innerHTML = renderPralayaHtml();
        return;
      }
      if (tabKey === "traditions") {
        drawerBody.innerHTML = `
          <div class="drawer-section">
            <h4>Vedic &amp; Upaniṣadic Perspective</h4>
            <p>${stage.deepDive.vedicPerspective}</p>
          </div>
          <div class="drawer-section">
            <h4>Purāṇic &amp; Sāṃkhya Perspective</h4>
            <p>${stage.deepDive.puranicPerspective}</p>
          </div>
        `;
        return;
      }

      // Default: overview + verses
      const hasJamison = stage.deepDive.verses.some((v) => v.translations.jamison);
      drawerBody.innerHTML = `
        <div class="drawer-section">
          <h4>Philosophical Context</h4>
          <p>${stage.deepDive.overview}</p>
        </div>
        ${
          hasJamison
            ? `<div style="display:flex; gap:0.45rem; margin-bottom:0.85rem;">
                <button type="button" class="glossary-pill ${transEdition === "griffith" ? "is-active" : ""}" data-ed="griffith">Griffith Translation</button>
                <button type="button" class="glossary-pill ${transEdition === "jamison" ? "is-active" : ""}" data-ed="jamison">Jamison &amp; Brereton (2014)</button>
               </div>`
            : ""
        }
        <div class="drawer-section">
          <h4>Primary Sanskrit Texts</h4>
          ${stage.deepDive.verses
            .map((v) => {
              const txt =
                transEdition === "jamison" && v.translations.jamison
                  ? v.translations.jamison
                  : v.translations.griffith;
              return `
                <div class="verse-card">
                  <div class="verse-card__cite" style="color:var(--gold); margin-bottom:0.35rem;">${v.source}</div>
                  <p class="verse-card__deva">${v.devanagari}</p>
                  <p class="verse-card__iast">${v.iast}</p>
                  <p class="verse-card__translation">${txt}</p>
                </div>`;
            })
            .join("")}
        </div>
      `;

      drawerBody.querySelectorAll("[data-ed]").forEach((btn) => {
        btn.addEventListener("click", () => {
          transEdition = btn.getAttribute("data-ed");
          drawStageTab("overview");
        });
      });
    }

    drawStageTab(initialTab);
    attachArchiveTabListeners((key) => drawStageTab(key));
    openDrawer();
  }

  // Bind Sanskrit term buttons
  document.querySelectorAll(".term-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      renderTermView(btn.getAttribute("data-term"));
    });
  });

  // Bind Explore Stage buttons
  document.querySelectorAll("[data-explore]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const stageId = btn.getAttribute("data-explore");
      const tab = btn.getAttribute("data-tab") || "overview";
      renderStageExplore(stageId, tab);
    });
  });

  // Bind Top Scriptural Archive button
  const btnArchive = document.getElementById("btn-archive");
  if (btnArchive) {
    btnArchive.addEventListener("click", () => {
      renderTermView("Para Brahman");
    });
  }

  /* ------------------------------------------------------------------------
     8. Cosmic Cinema Mode (Animated Storyboard & WebM Exporter)
     ------------------------------------------------------------------------ */
  const cinemaOverlay = document.getElementById("cinema-overlay");
  const cinemaCanvas = document.getElementById("cinema-canvas");
  const cinemaCloseBtn = document.getElementById("cinema-close-btn");
  const cinemaPlayBtn = document.getElementById("cinema-play-btn");
  const cinemaPrevBtn = document.getElementById("cinema-prev-btn");
  const cinemaNextBtn = document.getElementById("cinema-next-btn");
  const cinemaScrubber = document.getElementById("cinema-scrubber");
  const cinemaTime = document.getElementById("cinema-time");
  const cinemaChapters = document.getElementById("cinema-chapters");
  const cinemaVoiceBtn = document.getElementById("cinema-voice-btn");
  const cinemaVoiceSelect = document.getElementById("cinema-voice-select");
  const cinemaSpeedBtn = document.getElementById("cinema-speed-btn");
  const cinemaRecordBtn = document.getElementById("cinema-record-btn");
  const cinemaFullscreenBtn = document.getElementById("cinema-fullscreen-btn");

  const cinemaParallelBadge = document.getElementById("cinema-parallel-badge");
  const cinemaSubSanskrit = document.getElementById("cinema-sub-sanskrit");
  const cinemaSubRef = document.getElementById("cinema-sub-ref");
  const cinemaSubParallel = document.getElementById("cinema-sub-parallel");
  const cinemaSubText = document.getElementById("cinema-sub-text");

  function fmtSec(s) {
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  if (window.BrahmandaCinema && cinemaCanvas && cinemaOverlay) {
    const timeline = window.BrahmandaCinema.getTimeline();
    const totalDur = window.BrahmandaCinema.getTotalDuration();
    if (cinemaScrubber) cinemaScrubber.max = String(totalDur.toFixed(1));

    const SHORT_LABELS = [
      "01 · Void & Bindu",
      "02 · Mahā-Viṣṇu Multiverses",
      "03 · Big Bang & Egg Split",
      "04 · Praṇava (Oṃ)",
      "05 · Garbhodaka & Brahmā",
      "06 · Brahmā’s Blueprint",
      "07 · Tri-Guṇa Cascade",
      "08 · 5 Elements & Pañcīkaraṇa",
      "09 · Brahmāṇḍa & 14 Lokas",
      "10 · Earth & Living Flora",
      "11 · Atom & Paramātmā",
      "12 · Kalpa & Pralaya"
    ];
    if (cinemaChapters) {
      cinemaChapters.innerHTML = timeline
        .map(
          (sc, idx) =>
            `<button type="button" class="cinema-chap-btn ${idx === 0 ? "is-active" : ""}" data-cchap="${idx}">
              ${SHORT_LABELS[idx] || sc.chapter}
            </button>`
        )
        .join("");
      cinemaChapters.querySelectorAll("[data-cchap]").forEach((b) => {
        b.addEventListener("click", () => {
          window.BrahmandaCinema.jumpToChapter(Number(b.getAttribute("data-cchap")));
        });
      });
    }

    let lastHudScene = -1;
    window.BrahmandaCinema.init(cinemaCanvas, cinemaOverlay, (state) => {
      if (cinemaScrubber && document.activeElement !== cinemaScrubber) {
        cinemaScrubber.value = state.currentTime.toFixed(1);
      }
      if (cinemaTime) {
        cinemaTime.textContent = `${fmtSec(state.currentTime)} / ${fmtSec(state.totalDuration)}`;
      }
      if (cinemaPlayBtn) {
        cinemaPlayBtn.textContent = state.isPlaying ? "⏸ Pause" : "▶ Play";
        cinemaPlayBtn.classList.toggle("is-active", state.isPlaying);
      }
      if (cinemaVoiceBtn && state.voiceEnabled) {
        cinemaVoiceBtn.textContent = state.waitingForNarration
          ? "🎙 Syncing Voice…"
          : "🎙 Narration Synced";
      }
      if (state.index !== lastHudScene && state.scene) {
        lastHudScene = state.index;
        if (cinemaParallelBadge) cinemaParallelBadge.textContent = `Scene ${state.scene.chapter} · ${state.scene.parallel}`;
        if (cinemaSubSanskrit) cinemaSubSanskrit.textContent = state.scene.sanskrit;
        if (cinemaSubRef) cinemaSubRef.textContent = state.scene.verseRef;
        if (cinemaSubParallel) cinemaSubParallel.textContent = state.scene.parallel;
        if (cinemaSubText) cinemaSubText.textContent = state.scene.narration;
        if (cinemaChapters) {
          cinemaChapters.querySelectorAll("[data-cchap]").forEach((b, idx) => {
            b.classList.toggle("is-active", idx === state.index);
          });
        }
      }
    });

    const openCinema = () => {
      lastHudScene = -1;
      populateVoiceSelect();
      window.BrahmandaCinema.open(0);
    };

    function populateVoiceSelect() {
      if (!cinemaVoiceSelect || !window.BrahmandaCinema.getAvailableVoices) return;
      const voices = window.BrahmandaCinema.getAvailableVoices();
      if (!voices.length) return;
      const selectedURI = window.BrahmandaCinema.getSelectedVoiceURI();
      cinemaVoiceSelect.innerHTML = "";
      voices.forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v.voiceURI;
        opt.textContent = v.name
          .replace(/^Microsoft\s+/i, "")
          .replace(/\s*-\s*English\s*/i, " · ");
        if (v.voiceURI === selectedURI) opt.selected = true;
        cinemaVoiceSelect.appendChild(opt);
      });
    }

    if ("speechSynthesis" in window && typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", populateVoiceSelect);
    }
    if (cinemaVoiceSelect) {
      cinemaVoiceSelect.addEventListener("change", () => {
        window.BrahmandaCinema.setVoiceByURI(cinemaVoiceSelect.value);
      });
    }

    const btnCinemaOpen = document.getElementById("btn-cinema-open");
    const btnHeroCinema = document.getElementById("btn-hero-cinema");
    if (btnCinemaOpen) btnCinemaOpen.addEventListener("click", openCinema);
    if (btnHeroCinema) btnHeroCinema.addEventListener("click", openCinema);

    function getFullscreenElement() {
      return (
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement ||
        null
      );
    }

    function isAnyFullscreen() {
      return (
        getFullscreenElement() === cinemaOverlay ||
        cinemaOverlay.classList.contains("is-theater-fullscreen")
      );
    }

    function exitCinemaFullscreen() {
      cinemaOverlay.classList.remove("is-theater-fullscreen");
      if (getFullscreenElement()) {
        const exitFn =
          document.exitFullscreen ||
          document.webkitExitFullscreen ||
          document.mozCancelFullScreen ||
          document.msExitFullscreen;
        if (typeof exitFn === "function") {
          try {
            const p = exitFn.call(document);
            if (p && typeof p.catch === "function") p.catch(() => {});
          } catch (_) {}
        }
      }
      syncFullscreenButton();
    }

    function syncFullscreenButton() {
      if (!cinemaFullscreenBtn) return;
      const isFs = isAnyFullscreen();
      cinemaFullscreenBtn.classList.toggle("is-active", isFs);
      cinemaFullscreenBtn.setAttribute("aria-pressed", String(isFs));
      cinemaFullscreenBtn.textContent = isFs ? "⛶ Exit Fullscreen" : "⛶ Fullscreen";
    }

    if (cinemaFullscreenBtn) {
      cinemaFullscreenBtn.addEventListener("click", () => {
        if (isAnyFullscreen()) {
          exitCinemaFullscreen();
        } else {
          const reqFn =
            cinemaOverlay.requestFullscreen ||
            cinemaOverlay.webkitRequestFullscreen ||
            cinemaOverlay.mozRequestFullScreen ||
            cinemaOverlay.msRequestFullscreen;
          if (typeof reqFn === "function") {
            let settled = false;
            try {
              const p = reqFn.call(cinemaOverlay);
              if (p && typeof p.then === "function") {
                p.then(() => {
                  settled = true;
                  if (getFullscreenElement() !== cinemaOverlay) {
                    cinemaOverlay.classList.add("is-theater-fullscreen");
                  } else {
                    cinemaOverlay.classList.remove("is-theater-fullscreen");
                  }
                  syncFullscreenButton();
                }).catch(() => {
                  settled = true;
                  cinemaOverlay.classList.add("is-theater-fullscreen");
                  syncFullscreenButton();
                });
              }
            } catch (_) {
              settled = true;
              cinemaOverlay.classList.add("is-theater-fullscreen");
              syncFullscreenButton();
            }
            // Fallback for embedded webviews where requestFullscreen() neither resolves nor rejects
            setTimeout(() => {
              if (!settled && getFullscreenElement() !== cinemaOverlay && cinemaOverlay.classList.contains("is-open")) {
                cinemaOverlay.classList.add("is-theater-fullscreen");
                syncFullscreenButton();
              }
            }, 180);
          } else {
            cinemaOverlay.classList.add("is-theater-fullscreen");
            syncFullscreenButton();
          }
        }
      });
    }

    ["fullscreenchange", "webkitfullscreenchange", "mozfullscreenchange", "MSFullscreenChange"].forEach(
      (evt) => document.addEventListener(evt, syncFullscreenButton)
    );

    if (cinemaCloseBtn) {
      cinemaCloseBtn.addEventListener("click", () => {
        exitCinemaFullscreen();
        window.BrahmandaCinema.close();
      });
    }
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && cinemaOverlay.classList.contains("is-open")) {
        if (getFullscreenElement()) {
          return;
        }
        if (cinemaOverlay.classList.contains("is-theater-fullscreen")) {
          exitCinemaFullscreen();
          return;
        }
        window.BrahmandaCinema.close();
      }
    });

    if (cinemaPlayBtn) {
      cinemaPlayBtn.addEventListener("click", () => window.BrahmandaCinema.togglePlay());
    }
    if (cinemaPrevBtn) {
      cinemaPrevBtn.addEventListener("click", () => window.BrahmandaCinema.stepChapter(-1));
    }
    if (cinemaNextBtn) {
      cinemaNextBtn.addEventListener("click", () => window.BrahmandaCinema.stepChapter(1));
    }
    if (cinemaScrubber) {
      cinemaScrubber.addEventListener("input", () => {
        window.BrahmandaCinema.seekToTime(Number(cinemaScrubber.value));
      });
    }
    if (cinemaVoiceBtn) {
      cinemaVoiceBtn.addEventListener("click", () => {
        const active = window.BrahmandaCinema.toggleVoice();
        cinemaVoiceBtn.classList.toggle("is-active", active);
        cinemaVoiceBtn.setAttribute("aria-pressed", String(active));
        cinemaVoiceBtn.textContent = active ? "🎙 Narration Synced" : "🎙 Narration Off";
      });
    }
    const speeds = [1, 1.5, 0.75];
    let speedIdx = 0;
    if (cinemaSpeedBtn) {
      cinemaSpeedBtn.addEventListener("click", () => {
        speedIdx = (speedIdx + 1) % speeds.length;
        const s = speeds[speedIdx];
        window.BrahmandaCinema.setSpeed(s);
        cinemaSpeedBtn.textContent = `${s}× Speed`;
      });
    }
    if (cinemaRecordBtn) {
      cinemaRecordBtn.addEventListener("click", () => {
        window.BrahmandaCinema.toggleRecord((recording) => {
          cinemaRecordBtn.classList.toggle("is-recording", recording);
          cinemaRecordBtn.textContent = recording ? "⏹ Stop & Save .webm" : "⏺ Export Video (.webm)";
        });
      });
    }
  }
})();
