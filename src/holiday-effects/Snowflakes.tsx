
import { useMemo } from "react";

interface Flake {
  id: number;
  left: number;        // %
  delay: number;       // s
  duration: number;    // s
  size: number;        // px
  opacity: number;
  drift: number;       // px
}

const FLAKE_COUNT = 40;

export default function Snowflakes() {
  const flakes = useMemo<Flake[]>(() => {
    return Array.from({ length: FLAKE_COUNT }, (_, id) => ({
      id,
      left: Math.random() * 100,
      delay: Math.random() * 10,
      duration: 8 + Math.random() * 10,
      size: 8 + Math.random() * 14,
      opacity: 0.4 + Math.random() * 0.6,
      drift: -30 + Math.random() * 60,
    }));
  }, []);

  return (
    <div className="holiday-snowflakes" aria-hidden="true">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="holiday-snowflake"
          style={{
            left: `${f.left}%`,
            fontSize: `${f.size}px`,
            opacity: f.opacity,
            animationDelay: `${f.delay}s`,
            animationDuration: `${f.duration}s`,
            // CSS custom property for horizontal drift
            ["--drift" as string]: `${f.drift}px`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}
