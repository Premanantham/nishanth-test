import React, { useState } from 'react';

/**
 * Interactive Before / After comparison slider for handwritten recipe enhancement.
 */
export default function CompareSlider({ beforeSrc, afterSrc, beforeLabel = 'Original', afterLabel = 'Enhanced' }) {
  const [split, setSplit] = useState(50);

  return (
    <div className="compare-container" aria-label="Before and after image enhancement comparison">
      <img src={beforeSrc} alt={beforeLabel} draggable={false} />
      <div
        className="compare-after-wrap"
        style={{ clipPath: `inset(0 0 0 ${split}%)` }}
      >
        <img src={afterSrc} alt={afterLabel} draggable={false} />
      </div>
      <div className="compare-divider" style={{ left: `${split}%` }}>
        <span className="compare-handle">⇄</span>
      </div>
      <span className="compare-label" style={{ left: 10 }}>{beforeLabel}</span>
      <span className="compare-label" style={{ right: 10 }}>{afterLabel}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
        className="compare-range"
        aria-label="Slide to compare original and enhanced image"
      />
    </div>
  );
}
