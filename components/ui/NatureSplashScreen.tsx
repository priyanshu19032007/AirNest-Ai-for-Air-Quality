'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Leaf } from 'lucide-react';

const NATURE_THOUGHTS = [
  {
    theme: 'forest',
    text: 'Every clear breath is a small promise to the next generation.',
  },
  {
    theme: 'sunrise',
    text: 'Let the first light find a city ready to breathe.',
  },
  {
    theme: 'ocean',
    text: 'The ocean carries a cool breath farther than we can see.',
  },
  {
    theme: 'starlight',
    text: 'A clear sky is a quiet gift we can choose to protect.',
  },
  {
    theme: 'alpine',
    text: 'Dew on a leaf, stillness in the air, a world renewed.',
  },
  {
    theme: 'canopy',
    text: 'Protect the shade, and the shade will protect us.',
  },
  {
    theme: 'meadow',
    text: 'Clean air is the quiet beginning of every healthy day.',
  },
  {
    theme: 'rain',
    text: 'After rain, the earth reminds us what fresh air feels like.',
  },
  {
    theme: 'earth',
    text: 'We borrow this atmosphere; leave it kinder than we found it.',
  },
  {
    theme: 'breeze',
    text: 'A safer street starts with one thoughtful journey.',
  },
  {
    theme: 'wildflower',
    text: 'Make room for birdsong between the journeys and the noise.',
  },
  {
    theme: 'horizon',
    text: 'The blue horizon is worth every careful choice we make.',
  },
] as const;

export function NatureSplashScreen({ onComplete }: { onComplete: () => void }) {
  const [exiting, setExiting] = useState(false);
  const completed = useRef(false);
  const thought = useRef(NATURE_THOUGHTS[Math.floor(Math.random() * NATURE_THOUGHTS.length)]);

  useEffect(() => {
    const timer = window.setTimeout(() => setExiting(true), 5350);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => {
      if (completed.current) return;
      completed.current = true;
      onComplete();
    }, 550);
    return () => window.clearTimeout(timer);
  }, [exiting, onComplete]);

  return (
    <div
      className="nature-splash"
      data-theme={thought.current.theme}
      data-exiting={exiting}
      role="status"
      aria-live="polite"
      aria-label="AirNest clean-air welcome"
    >
      <div className="nature-splash__glow nature-splash__glow--one" aria-hidden="true" />
      <div className="nature-splash__glow nature-splash__glow--two" aria-hidden="true" />
      <div className="nature-splash__content">
        <div className="nature-splash__brand">
          <Leaf className="h-5 w-5" aria-hidden="true" />
          <span>AirNest</span>
        </div>
        <div className="nature-splash__thought">
          <p key={thought.current.text}>{thought.current.text}</p>
          <span>A little care for the air we share.</span>
        </div>
        <button
          type="button"
          onClick={() => setExiting(true)}
          className="nature-splash__skip"
          aria-label="Skip welcome screen"
        >
          <span>Skip intro</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
