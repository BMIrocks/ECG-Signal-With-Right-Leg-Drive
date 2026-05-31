import { useEffect, useRef } from 'react';
import { useHeartRate } from '../hooks/useHeartRate';

const ZONE_META = {
  waiting:      { label: 'Waiting…',      color: '#64748b', bg: 'rgba(100,116,139,0.10)', icon: '◌' },
  bradycardia:  { label: 'Bradycardia',   color: '#60a5fa', bg: 'rgba(96,165,250,0.10)',  icon: '↓' },
  normal:       { label: 'Normal',        color: '#00e5a0', bg: 'rgba(0,229,160,0.10)',   icon: '♥' },
  elevated:     { label: 'Elevated',      color: '#fbbf24', bg: 'rgba(251,191,36,0.10)',  icon: '↑' },
  tachycardia:  { label: 'Tachycardia',   color: '#f87171', bg: 'rgba(248,113,113,0.10)', icon: '⚡' },
};

/**
 * HeartRateDisplay
 * Props:
 *   samples   – raw ADC sample array from useECGStream
 *   compact   – boolean, smaller variant for sidebar/cards
 */
export default function HeartRateDisplay({ samples, compact = false }) {
  const { bpm, rrMs, zone, confidence } = useHeartRate(samples);
  const meta   = ZONE_META[zone] || ZONE_META.waiting;
  const prevBpm = useRef(0);
  const animRef = useRef(null);

  // Flash animation when BPM updates
  useEffect(() => {
    if (bpm > 0 && bpm !== prevBpm.current) {
      prevBpm.current = bpm;
      animRef.current?.classList.remove('bpm-flash');
      void animRef.current?.offsetWidth; // reflow
      animRef.current?.classList.add('bpm-flash');
    }
  }, [bpm]);

  if (compact) {
    return (
      <div className="hr-compact" style={{ '--zone-color': meta.color, '--zone-bg': meta.bg }}>
        <span className="hr-compact-icon" style={{ animationDuration: bpm > 0 ? `${60000 / bpm}ms` : '1000ms' }}>
          {meta.icon}
        </span>
        <span className="hr-compact-bpm" ref={animRef}>
          {bpm > 0 ? bpm : '—'}
        </span>
        <span className="hr-compact-unit">BPM</span>
        <span className="hr-compact-zone">{meta.label}</span>
      </div>
    );
  }

  return (
    <div className="hr-card" style={{ '--zone-color': meta.color, '--zone-bg': meta.bg }}>
      {/* Animated heart icon */}
      <div
        className="hr-heart"
        style={{ animationDuration: bpm > 0 ? `${60000 / bpm}ms` : '1200ms' }}
      >
        {meta.icon}
      </div>

      {/* BPM number */}
      <div className="hr-bpm-row">
        <span className="hr-bpm-value" ref={animRef}>
          {bpm > 0 ? bpm : '—'}
        </span>
        <div className="hr-bpm-meta">
          <span className="hr-unit">BPM</span>
          <span className="hr-zone-label">{meta.label}</span>
        </div>
      </div>

      {/* RR interval */}
      {rrMs > 0 && (
        <div className="hr-rr">
          RR interval: <span className="hr-rr-val">{rrMs} ms</span>
        </div>
      )}

      {/* Confidence bar */}
      <div className="hr-confidence">
        <div className="hr-conf-label">Signal quality</div>
        <div className="hr-conf-bar-wrap">
          <div
            className="hr-conf-bar"
            style={{ width: `${confidence}%` }}
          />
        </div>
        <div className="hr-conf-pct">{confidence}%</div>
      </div>

      {/* Zone range hints */}
      <div className="hr-zones-row">
        {[
          { key: 'bradycardia', range: '<60' },
          { key: 'normal',      range: '60–100' },
          { key: 'elevated',    range: '100–150' },
          { key: 'tachycardia', range: '>150' },
        ].map(z => (
          <div
            key={z.key}
            className={`hr-zone-pip ${zone === z.key ? 'active' : ''}`}
            style={{ '--pip-color': ZONE_META[z.key].color }}
          >
            <div className="pip-dot" />
            <span className="pip-range">{z.range}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
