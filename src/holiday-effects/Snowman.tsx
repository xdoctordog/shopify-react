
export default function Snowman() {
  return (
    <svg
      className="holiday-snowman"
      viewBox="0 0 120 160"
      aria-hidden="true"
    >
      {/* Hat */}
      <rect x="40" y="14" width="40" height="8" fill="#111" />
      <rect x="48" y="0" width="24" height="14" fill="#111" />
      {/* Head */}
      <circle cx="60" cy="40" r="20" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
      {/* Eyes */}
      <circle cx="53" cy="36" r="2" fill="#111" />
      <circle cx="67" cy="36" r="2" fill="#111" />
      {/* Nose (carrot) */}
      <polygon points="60,42 66,44 60,46" fill="#f97316" />
      {/* Body */}
      <circle cx="60" cy="85" r="30" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
      {/* Buttons */}
      <circle cx="60" cy="75" r="3" fill="#111" />
      <circle cx="60" cy="90" r="3" fill="#111" />
      <circle cx="60" cy="105" r="3" fill="#111" />
      {/* Scarf */}
      <rect x="40" y="58" width="40" height="6" fill="#e53935" />
      {/* Arms */}
      <line x1="30" y1="85" x2="10" y2="70" stroke="#5a3825" strokeWidth="3" />
      <line x1="90" y1="85" x2="110" y2="70" stroke="#5a3825" strokeWidth="3" />
    </svg>
  );
}
