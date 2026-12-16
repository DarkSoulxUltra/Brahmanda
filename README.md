# Brahmāṇḍa — The Sacred Architecture of Creation (Sṛṣṭi)

> **An interactive, zero-dependency web presentation & 12-chapter animated cosmic documentary** visualizing Hindu cosmology (*Sṛṣṭi*) across the **Vedas, Upaniṣads, Sāṃkhya Philosophy, and Purāṇas**—bridged seamlessly with **Big Bang & modern astrophysics parallels**.

[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero_(Vanilla_JS_%2B_Canvas_2D)-D4AF37?style=flat-square)](#installation--running-locally)
[![Audio](https://img.shields.io/badge/Audio-Web_Audio_136.1Hz_Om_%2B_TTS-38BDF8?style=flat-square)](#cosmic-cinema-mode--creation-film)
[![License: MIT](https://img.shields.io/badge/License-MIT-E87A90?style=flat-square)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub_Pages_Ready-2DD4BF?style=flat-square)](.github/workflows/deploy-pages.yml)

---

## Visual Snapshots

| Scroll Stage 01 · The Primordial Void (*Nāsadīya Sūkta*) | Cinema Ch 02 · Mahā-Viṣṇu Exhaling Multiverses |
| :---: | :---: |
| ![The Primordial Void — Rig Veda 10.129](docs/screenshots/stage-1-primordial-void.png) | ![Maha-Vishnu Exhaling Countless Brahmandas](docs/screenshots/cinema-maha-vishnu-multiverses.png) |

| Scroll Stage 07 · The Eternal Cycle (*Kālacakra*) | Cinema Mode · Synchronized Narration & Scrubber |
| :---: | :---: |
| ![Kalachakra 4.32B-Year Cosmic Wheel](docs/screenshots/stage-7-kalachakra-cycle.png) | ![Cosmic Film Player with Narrator Voice Lock](docs/screenshots/cinema-player-void-bindu.png) |

---

## Use Cases

- **Classroom & Lecture Presentations**: Teach Vedic, Sāṃkhya, and Purāṇic creation models visually with clickable Sanskrit terms, Devanagari + IAST transliterations, and side-by-side scholarly translations (*Griffith* & *Jamison/Brereton*).
- **Science & Philosophy Talks**: Bridge ancient Indian metaphysics (*Tad Ekam*, *Hiraṇyagarbha*, *Nāda Brahma*, *Pralaya*) with modern cosmology (*Quantum Vacuum*, *Inflation*, *E = mc²*, *Baryon Acoustic Oscillations*, *Big Bounce*).
- **Museums, Exhibitions & Cultural Kiosks**: Run full-screen with the generative `136.1 Hz` Web Audio *Oṃ* drone and smooth 60fps Canvas backdrop.
- **Standalone Video Export**: Launch **Cosmic Cinema Mode** (`▶ Creation Film`) and click **`⏺ Export Video (.webm)`** to record a downloadable animated documentary directly from your browser.

---

## Interactive Architecture

```mermaid
flowchart LR
    A["Stage 1: Para Brahman & Void\n(Rig Veda 10.129)"] --> B["Stage 2: Garbhodaka & Hiranyagarbha\n(Rig Veda 10.121)"]
    B --> C["Stage 3: Pranava Om & Kala\n(Mandukya Upanishad)"]
    C --> D["Stage 4: Maha Vishnu & Brahma\n(Bhagavata Purana 3.8.15)"]
    D --> E["Stage 5: Purusha, Prakriti & Gunas\n(Samkhya Karika 22)"]
    E --> F["Stage 6: 5 Elements & 14 Lokas\n(Taittiriya Upanishad 2.1.1)"]
    F --> G["Stage 7: Kalachakra & Pralaya\n(Bhagavad Gita 8.17)"]
    G -. "Dissolution returns to Void" .-> A
```

### Core Experiences Included
1. **7-Stage Scroll Journey**: Fixed Sanskrit side-rail progress indicator, scroll-interpolated 60fps HTML5 Canvas background, scroll-driven *Sahasrāra* lotus bloom, interactive *Māṇḍūkya Oṃ* syllable selector, interactive *Sattva / Rajas / Tamas* triangle & *Kṣobha* imbalance slider, *Pañca Mahābhūtas* geometric cards, proportional `4:3:2:1` *Kālacakra* wheel, and a slide-over **Scriptural Archive Drawer** (`25 Tattvas`, `14 Lokas`, `4 Pralayas`, full 7-verse *Nāsadīya Sūkta*, and Sanskrit glossary).
2. **Cosmic Cinema Mode (`▶ Creation Film`)**: A **5-minute (`5:03`)**, **12-chapter** animated film featuring **Kāraṇodakaśāyī Viṣṇu** exhaling multiverses, **Big Bang inflation**, **Garbhodakaśāyī Viṣṇu** & **Brahmā's lotus**, **Sāṃkhya** evolution, **14 Lokas**, **Kṣīrodakaśāyī Viṣṇu** indwelling every atom, and **Pralaya**—with **utterance-locked TTS voiceover**, **offscreen cross-dissolve compositing**, speed controls, and **`.webm` export**.

---

## Installation & Running Locally

No build tools, bundlers, or external npm packages are required.

### 1. Clone the Repository
```bash
git clone https://github.com/DarkSoulxUltra/Brahmanda.git
cd Brahmanda
```

### 2. Launch (Choose Any Method)

- **Option A — Python Built-in Server (Recommended)**
  ```bash
  python -m http.server 8765 --bind 127.0.0.1
  ```
  Then open **http://127.0.0.1:8765/** in Chrome, Edge, Firefox, or Safari.

- **Option B — Node.js / `npx`**
  ```bash
  npx serve .
  ```

- **Option C — Direct File Open**
  Double-click `index.html` to open it directly in any modern browser (all data and scripts run cleanly without a server).

### 3. Deploy Live on GitHub Pages
1. Push this repository to `main` on GitHub.
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The workflow in [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) publishes the site automatically to `https://darksoulxultra.github.io/Brahmanda/`.

---

## Primary Scriptural Sources

| Tradition / Text | Verses / Sections | Cosmological Focus |
| :--- | :--- | :--- |
| **Rig Veda** | `10.129` (*Nāsadīya Sūkta*), `10.121` (*Hiraṇyagarbha*), `10.90` (*Puruṣa*) | Pre-cosmic *Tad Ekam*, *Tapas*, *Kāma*, Golden Embryo, Cosmic *Puruṣa* |
| **Upaniṣads** | *Chāndogya* `6.2.1`, *Māṇḍūkya* `1, 7`, *Taittirīya* `2.1.1` | Non-dual *Sat*, *Oṃ* (`A-U-M` + *Turīya*), *Pañca Mahābhūtas* cascade |
| **Sāṃkhya Darśana** | *Sāṃkhya Kārikā* `12, 13, 22` | *Puruṣa–Prakṛti*, *Tri-Guṇas*, *Mahat*, *Ahaṃkāra*, **25 Tattvas** |
| **Purāṇas & Smṛti** | *Śrīmad-Bhāgavatam* `3.8.15`, *Viṣṇu Purāṇa*, *Brahma-saṁhitā* `5.35, 5.47`, *Manusmṛti* `1.5–12`, *Bhagavad Gītā* `8.17` | Three *Puruṣāvatāras*, *Ananta Śeṣa* & *Brahmā*, **14 Lokas**, `4.32B`-yr *Kalpa*, **4 Pralayas** |

---

## Repository Structure

```text
Brahmanda/
├── .github/workflows/
│   └── deploy-pages.yml        # GitHub Pages auto-deployment workflow
├── docs/screenshots/           # Visual previews for README
├── data/
│   └── scriptures.js           # Verified Sanskrit Devanagari, IAST, translations & 12 film chapters
├── scripts/
│   ├── cosmos-canvas.js        # 60fps scroll-driven cosmic backdrop
│   ├── audio-engine.js         # Web Audio API 136.1 Hz Om drone synthesizer
│   ├── cinema-engine.js        # 12-chapter animated documentary & .webm video exporter
│   └── app.js                  # Scroll choreography, interactive diagrams & glossary drawer
├── styles/
│   └── main.css                # Cosmic void design system & responsive layouts
├── .gitignore
├── .nojekyll
├── index.html
├── LICENSE                     # MIT License
├── package.json
└── README.md
```

---

## License

Released under the [MIT License](LICENSE).
