/**
 * Brahmanda — Web Audio API Harmonic Soundscape (136.1 Hz Cosmic Om Drone)
 * Generates a meditative, zero-asset Tanpura-inspired harmonic drone with stage-aware timbre.
 */

window.BrahmandaAudio = (function () {
  let ctx = null;
  let masterGain = null;
  let filter = null;
  let oscFundamental = null;
  let oscFifth = null;
  let oscOctave = null;
  let oscSub = null;
  let lfo = null;
  let isPlaying = false;
  let currentStageIndex = 0;

  const STAGE_FREQS = [136.1, 144.0, 136.1, 162.0, 174.61, 196.0, 128.0];

  function initGraph() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.Q.value = 1.4;

    const baseFreq = STAGE_FREQS[currentStageIndex] || 136.1;

    oscFundamental = ctx.createOscillator();
    oscFundamental.type = "sine";
    oscFundamental.frequency.value = baseFreq;

    oscSub = ctx.createOscillator();
    oscSub.type = "sine";
    oscSub.frequency.value = baseFreq * 0.5;

    oscFifth = ctx.createOscillator();
    oscFifth.type = "triangle";
    oscFifth.frequency.value = baseFreq * 1.5;

    oscOctave = ctx.createOscillator();
    oscOctave.type = "sine";
    oscOctave.frequency.value = baseFreq * 2.002; // gentle natural shimmer

    const gFund = ctx.createGain();
    gFund.gain.value = 0.42;
    const gSub = ctx.createGain();
    gSub.gain.value = 0.24;
    const gFifth = ctx.createGain();
    gFifth.gain.value = 0.09;
    const gOct = ctx.createGain();
    gOct.gain.value = 0.08;

    // Gentle meditative breathing LFO on filter cutoff
    lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    oscFundamental.connect(gFund);
    oscSub.connect(gSub);
    oscFifth.connect(gFifth);
    oscOctave.connect(gOct);

    gFund.connect(filter);
    gSub.connect(filter);
    gFifth.connect(filter);
    gOct.connect(filter);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    oscFundamental.start();
    oscSub.start();
    oscFifth.start();
    oscOctave.start();
    lfo.start();
    return true;
  }

  return {
    toggle() {
      if (!ctx && !initGraph()) {
        return false;
      }
      if (ctx.state === "suspended") {
        ctx.resume();
      }
      const now = ctx.currentTime;
      if (!isPlaying) {
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.exponentialRampToValueAtTime(0.14, now + 1.4);
        isPlaying = true;
      } else {
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
        isPlaying = false;
      }
      return isPlaying;
    },

    setStage(index) {
      currentStageIndex = Math.max(0, Math.min(6, index));
      if (!ctx || !isPlaying) return;
      const freq = STAGE_FREQS[currentStageIndex] || 136.1;
      const now = ctx.currentTime;
      oscFundamental.frequency.setTargetAtTime(freq, now, 1.1);
      oscSub.frequency.setTargetAtTime(freq * 0.5, now, 1.1);
      oscFifth.frequency.setTargetAtTime(freq * 1.5, now, 1.1);
      oscOctave.frequency.setTargetAtTime(freq * 2.002, now, 1.1);
      filter.frequency.setTargetAtTime(340 + currentStageIndex * 42, now, 1.1);
    },

    pulseOmTone(multiplier = 1) {
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = "sine";
      bell.frequency.setValueAtTime(136.1 * multiplier, now);
      bellGain.gain.setValueAtTime(0.001, now);
      bellGain.gain.exponentialRampToValueAtTime(0.09, now + 0.08);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      bell.connect(bellGain);
      bellGain.connect(ctx.destination);
      bell.start(now);
      bell.stop(now + 2.25);
    },

    isActive() {
      return isPlaying;
    }
  };
})();
