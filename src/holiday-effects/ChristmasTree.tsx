
export default function ChristmasTree() {
  return (
    <svg
      className="holiday-tree"
      viewBox="0 0 120 180"
      aria-hidden="true"
    >
      {/* Star */}
      <polygon points="60,8 66,24 82,24 69,34 74,50 60,40 46,50 51,34 38,24 54,24" fill="#ffd700" />
      {/* Top tier */}
      <polygon points="60,50 90,100 30,100" fill="#1f6b3a" />
      {/* Middle tier */}
      <polygon points="60,75 100,130 20,130" fill="#1a5a30" />
      {/* Bottom tier */}
      <polygon points="60,100 110,160 10,160" fill="#154a26" />
      {/* Trunk */}
      <rect x="52" y="160" width="16" height="15" fill="#5a3825" />
      {/* Ornaments */}
      <circle cx="50" cy="85" r="4" fill="#e53935" />
      <circle cx="72" cy="95" r="4" fill="#ffd700" />
      <circle cx="40" cy="120" r="4" fill="#e53935" />
      <circle cx="80" cy="125" r="4" fill="#ffd700" />
      <circle cx="60" cy="140" r="4" fill="#e53935" />
    </svg>
  );
}
