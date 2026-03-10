/**
 * Lightweight beep sounds using the Web Audio API.
 * No external audio files needed.
 */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

function play(freq: number, duration: number, type: OscillatorType = "sine", volume = 0.3) {
  try {
    const ac = getCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = volume;

    // Fade out to avoid click
    gain.gain.setValueAtTime(volume, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);

    osc.connect(gain);
    gain.connect(ac.destination);

    osc.start();
    osc.stop(ac.currentTime + duration);
  } catch {
    // Silently ignore — audio not critical
  }
}

/** Short high-pitched beep — successful scan */
export function beepSuccess() {
  play(1200, 0.12, "sine", 0.25);
  setTimeout(() => play(1600, 0.15, "sine", 0.2), 100);
}

/** Low buzz — scan error */
export function beepError() {
  play(300, 0.25, "square", 0.15);
}

/** Subtle tick — item added (non-IMEI) */
export function beepTick() {
  play(800, 0.06, "sine", 0.15);
}
