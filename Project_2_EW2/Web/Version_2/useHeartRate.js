import { useMemo, useRef } from 'react';

const FS = 250; // sample rate Hz

/**
 * Pan-Tompkins QRS detector — real-time implementation
 *
 * Pipeline:
 *  raw ADC → band-pass (5–15 Hz) → differentiate → square → moving-window integrate
 *  → adaptive threshold → R-peak detection → RR-interval → BPM
 *
 * Returns: { bpm, rrMs, zone, confidence }
 */
export function useHeartRate(samples) {
  // Keep state across renders without triggering re-renders for internal values
  const stateRef = useRef({
    spki: 0,   // signal peak estimate (integrator)
    npki: 0,   // noise peak estimate (integrator)
    spkf: 0,   // signal peak (filtered)
    npkf: 0,   // noise peak (filtered)
    rrAvg1: 0, // avg of last 8 RR intervals
    rrAvg2: 0, // avg of last 8 RR (missed-beat check)
    rrHistory: [],
    lastPeakIdx: -FS, // last detected R-peak sample index
  });

  const result = useMemo(() => {
    if (samples.length < FS * 2) {
      // Need at least 2 seconds to compute reliably
      return { bpm: 0, rrMs: 0, zone: 'waiting', confidence: 0 };
    }

    // ── 1. ADC → mV ────────────────────────────────────────────────────────
    const SCALE = (2.42 / 6) / Math.pow(2, 23) * 1000;
    const sig = samples.map(v => v * SCALE);

    // ── 2. Band-pass filter (5–15 Hz) via cascaded IIR ────────────────────
    const bp = bandpass(sig);

    // ── 3. Derivative filter (emphasises slope of QRS) ─────────────────────
    const deriv = derivative(bp);

    // ── 4. Squaring (all positive, amplifies large slopes) ─────────────────
    const sq = deriv.map(v => v * v);

    // ── 5. Moving-window integration (window = 150 ms) ─────────────────────
    const WIN = Math.round(0.15 * FS); // 37 samples
    const mwi = movingWindowIntegrate(sq, WIN);

    // ── 6. Adaptive threshold + R-peak detection ───────────────────────────
    const peaks = detectPeaks(mwi, stateRef.current);

    if (peaks.length < 2) {
      return { bpm: 0, rrMs: 0, zone: 'waiting', confidence: 0 };
    }

    // ── 7. RR intervals → BPM ──────────────────────────────────────────────
    const rrIntervals = [];
    for (let i = 1; i < peaks.length; i++) {
      const rrSamples = peaks[i] - peaks[i - 1];
      const rrMs      = (rrSamples / FS) * 1000;
      // Physiologically valid: 300–2000 ms = 30–200 BPM
      if (rrMs >= 300 && rrMs <= 2000) rrIntervals.push(rrMs);
    }

    if (rrIntervals.length === 0) {
      return { bpm: 0, rrMs: 0, zone: 'waiting', confidence: 0 };
    }

    // Use median of last 5 RR intervals for stability
    const recent = rrIntervals.slice(-5);
    recent.sort((a, b) => a - b);
    const medRR = recent[Math.floor(recent.length / 2)];
    const bpm   = Math.round(60000 / medRR);

    // Confidence: how consistent are the RR intervals?
    const mean   = recent.reduce((s, v) => s + v, 0) / recent.length;
    const stddev = Math.sqrt(recent.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / recent.length);
    const cv     = stddev / mean; // coefficient of variation
    const confidence = Math.max(0, Math.min(100, Math.round((1 - cv * 3) * 100)));

    return {
      bpm,
      rrMs:  Math.round(medRR),
      zone:  hrZone(bpm),
      confidence,
      peaks: peaks.length,
    };
  }, [samples]);

  return result;
}

// ── DSP helpers ──────────────────────────────────────────────────────────────

/** Butterworth-style band-pass 5–15 Hz at 250 Hz (IIR biquad approximation) */
function bandpass(sig) {
  const n = sig.length;
  const out = new Float64Array(n);

  // High-pass at 5 Hz
  let hp = new Float64Array(n);
  const alphaHP = 1 / (1 + 2 * Math.PI * 5 / FS);
  hp[0] = sig[0];
  for (let i = 1; i < n; i++) {
    hp[i] = alphaHP * (hp[i-1] + sig[i] - sig[i-1]);
  }

  // Low-pass at 15 Hz
  const alphaLP = (2 * Math.PI * 15 / FS) / (1 + 2 * Math.PI * 15 / FS);
  out[0] = hp[0];
  for (let i = 1; i < n; i++) {
    out[i] = out[i-1] + alphaLP * (hp[i] - out[i-1]);
  }

  return out;
}

/** Five-point derivative: emphasises QRS slope */
function derivative(sig) {
  const n   = sig.length;
  const out = new Float64Array(n);
  const h   = 1 / (8 * (1 / FS));
  for (let i = 2; i < n - 2; i++) {
    out[i] = h * (-sig[i-2] - 2*sig[i-1] + 2*sig[i+1] + sig[i+2]);
  }
  return out;
}

/** Moving-window integrator */
function movingWindowIntegrate(sq, win) {
  const n   = sq.length;
  const out = new Float64Array(n);
  let   sum = 0;
  for (let i = 0; i < n; i++) {
    sum += sq[i];
    if (i >= win) sum -= sq[i - win];
    out[i] = sum / win;
  }
  return out;
}

/**
 * Adaptive threshold peak detection (simplified Pan-Tompkins).
 * Returns array of sample indices where R-peaks were found.
 */
function detectPeaks(mwi, state) {
  const n      = mwi.length;
  const peaks  = [];
  const REFRAC = Math.round(0.2 * FS); // 200 ms refractory period

  // Initialise thresholds from first 2 seconds
  if (state.spki === 0) {
    let initMax = 0;
    for (let i = 0; i < Math.min(FS * 2, n); i++) {
      if (mwi[i] > initMax) initMax = mwi[i];
    }
    state.spki = initMax * 0.875;
    state.npki = initMax * 0.125;
  }

  let threshold1 = state.npki + 0.25 * (state.spki - state.npki);
  let lastPeak   = -REFRAC;

  for (let i = 1; i < n - 1; i++) {
    // Local maximum
    if (mwi[i] <= mwi[i-1] || mwi[i] < mwi[i+1]) continue;
    const val = mwi[i];

    if (val > threshold1 && (i - lastPeak) > REFRAC) {
      // R-peak candidate
      state.spki = 0.125 * val + 0.875 * state.spki;
      peaks.push(i);
      lastPeak = i;
    } else {
      // Noise peak
      state.npki = 0.125 * val + 0.875 * state.npki;
    }

    threshold1 = state.npki + 0.25 * (state.spki - state.npki);
  }

  return peaks;
}

/** Classify BPM into clinical zones */
function hrZone(bpm) {
  if (bpm <= 0)   return 'waiting';
  if (bpm < 60)   return 'bradycardia';
  if (bpm <= 100) return 'normal';
  if (bpm <= 150) return 'elevated';
  return 'tachycardia';
}
