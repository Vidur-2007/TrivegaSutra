import { useId } from "react";

/**
 * Static hero illustration: three agents orbiting one plan. Pure SVG, no animation, so it is
 * the same in reduced-motion and simple view. Used by the static story and How it works.
 */
export function AgentOrbit({ label, names }: { label: string; names: [string, string, string] }) {
  const core = `core${useId().replace(/:/g, "")}`;
  const agents = [
    { name: names[0], color: "#6E7BFF", x: 200, y: 52, glyph: "M" },
    { name: names[1], color: "#F2A33A", x: 328, y: 274, glyph: "W" },
    { name: names[2], color: "#F0686D", x: 72, y: 274, glyph: "D" },
  ];
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={label} className="h-auto w-full">
      <defs>
        <radialGradient id={core} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F5F2EA" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#F5F2EA" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="150" fill="none" stroke="rgba(255,255,255,0.12)" />
      <circle cx="200" cy="200" r="104" fill="none" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 7" />
      {/* the loop: Mastermind → Workhorse → Devil's Advocate → back to Workhorse */}
      <path d="M200 52 A150 150 0 0 1 328 274" fill="none" stroke="#6E7BFF" strokeOpacity="0.6" strokeWidth="2" />
      <path d="M328 274 A150 150 0 0 1 72 274" fill="none" stroke="#F2A33A" strokeOpacity="0.6" strokeWidth="2" />
      <path d="M72 274 Q200 220 328 274" fill="none" stroke="#F0686D" strokeOpacity="0.7" strokeWidth="2" strokeDasharray="5 6" />
      <circle cx="200" cy="200" r="70" fill={`url(#${core})`} opacity="0.25" />
      {/* the plan */}
      <g transform="translate(160 165)">
        <rect width="80" height="70" rx="10" fill="#F5F2EA" />
        <rect x="12" y="14" width="40" height="6" rx="3" fill="#121726" opacity="0.8" />
        <rect x="12" y="28" width="56" height="5" rx="2.5" fill="#5A6273" opacity="0.6" />
        <rect x="12" y="40" width="48" height="5" rx="2.5" fill="#5A6273" opacity="0.6" />
        <circle cx="62" cy="54" r="7" fill="#2FB67C" />
        <path d="M58.5 54 l2.5 2.5 l4.5 -5" stroke="#0E1424" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
      {agents.map((a) => (
        <g key={a.glyph}>
          <circle cx={a.x} cy={a.y} r="30" fill="#0E1424" stroke={a.color} strokeWidth="3" />
          <text x={a.x} y={a.y + 7} textAnchor="middle" fontFamily="var(--app-font-mono)" fontSize="20" fill={a.color}>
            {a.glyph}
          </text>
          <text x={a.x} y={a.y + (a.y < 100 ? -42 : 52)} textAnchor="middle" fontFamily="var(--app-font-sans)" fontSize="14" fill="#F5F2EA">
            {a.name}
          </text>
        </g>
      ))}
    </svg>
  );
}
