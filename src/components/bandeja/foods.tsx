import type { TrayItem } from "./catalog";

/** Gradientes compartidos. Se montan UNA vez por página (ids globales); ver BandejaBuilder. */
export function FoodDefs() {
  return (
    <defs>
      <radialGradient id="bd-chicken" cx="40%" cy="35%" r="75%">
        <stop offset="0%" stopColor="#f6b84a" />
        <stop offset="55%" stopColor="#d9822b" />
        <stop offset="100%" stopColor="#a8541a" />
      </radialGradient>
      <radialGradient id="bd-lettuce" cx="50%" cy="45%" r="60%">
        <stop offset="0%" stopColor="#9ad66b" />
        <stop offset="100%" stopColor="#4f9a3a" />
      </radialGradient>
      <linearGradient id="bd-cup" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#b3001f" />
        <stop offset="45%" stopColor="#e4002b" />
        <stop offset="100%" stopColor="#a30020" />
      </linearGradient>
      <linearGradient id="bd-fry" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffd45e" />
        <stop offset="100%" stopColor="#efa91f" />
      </linearGradient>
      <linearGradient id="bd-tray" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f0113c" />
        <stop offset="100%" stopColor="#b0001f" />
      </linearGradient>
      <pattern id="bd-liner" width="14" height="14" patternUnits="userSpaceOnUse">
        <rect width="14" height="14" fill="#fff6e6" />
        <path d="M0 14L14 0" stroke="#f1e2c6" strokeWidth="1" />
      </pattern>
    </defs>
  );
}

function Steam({ x = 0, y = -22 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke="#ffffff" strokeLinecap="round">
      <path className="bd-steam bd-steam-1" d="M-10 0c-5-6 5-10 0-18" strokeWidth="2.4" />
      <path className="bd-steam bd-steam-2" d="M0 2c-5-6 5-10 0-18" strokeWidth="2.4" />
      <path className="bd-steam bd-steam-3" d="M10 0c-5-6 5-10 0-18" strokeWidth="2.4" />
    </g>
  );
}

function Pollo() {
  return (
    <g>
      {/* hueso */}
      <path d="M22 -2L42 -12" stroke="#f4ead4" strokeWidth="7" strokeLinecap="round" />
      <circle cx="44" cy="-16" r="5" fill="#f4ead4" />
      <circle cx="46" cy="-8" r="5" fill="#f4ead4" />
      {/* cuerpo */}
      <path
        d="M-32 -4C-32 -24 -6 -29 11 -24C30 -19 36 -2 27 13C18 28 -9 30 -24 19C-32 13 -32 5 -32 -4Z"
        fill="url(#bd-chicken)"
        stroke="#8a4713"
        strokeWidth="1.6"
      />
      {/* piel crocante */}
      <g fill="#7a3a0c" opacity="0.4">
        <circle cx="-14" cy="-8" r="2.4" />
        <circle cx="2" cy="-14" r="2" />
        <circle cx="14" cy="-2" r="2.6" />
        <circle cx="-4" cy="8" r="2.2" />
        <circle cx="-20" cy="8" r="1.8" />
        <circle cx="10" cy="14" r="2" />
      </g>
      <path
        d="M-22 -14C-12 -22 4 -22 14 -16"
        stroke="#fff"
        strokeOpacity="0.4"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <Steam x={-2} y={-26} />
    </g>
  );
}

function Papas() {
  const fries = [-34, -24, -14, -5, 4, 13, 23, 33];
  return (
    <g>
      {fries.map((a, i) => (
        <rect
          key={a}
          x="-4"
          y={-40 + (i % 3) * 3}
          width="8"
          height="46"
          rx="3"
          fill="url(#bd-fry)"
          stroke="#d18a12"
          strokeWidth="0.8"
          transform={`translate(0 8) rotate(${a} 0 40)`}
        />
      ))}
      {/* cartucho */}
      <path
        d="M-26 6H26L20 34Q0 40 -20 34Z"
        fill="url(#bd-cup)"
        stroke="#8f0018"
        strokeWidth="1.4"
      />
      <path d="M-18 14H18" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" />
      <Steam x={0} y={-36} />
    </g>
  );
}

function Ensalada() {
  return (
    <g>
      <circle r="32" fill="#fff" stroke="#e3e3e3" strokeWidth="1.5" />
      <circle r="27" fill="url(#bd-lettuce)" />
      <g fill="#6cb84d" stroke="#3f8a2e" strokeWidth="0.8">
        <ellipse cx="-12" cy="-8" rx="11" ry="6" transform="rotate(-30 -12 -8)" />
        <ellipse cx="12" cy="-10" rx="10" ry="5.5" transform="rotate(35 12 -10)" />
        <ellipse cx="2" cy="12" rx="12" ry="6" transform="rotate(8 2 12)" />
      </g>
      <g>
        <circle cx="-10" cy="6" r="7" fill="#e4002b" />
        <circle cx="-10" cy="6" r="3.6" fill="#ff6b6b" />
        <circle cx="12" cy="4" r="6.5" fill="#e4002b" />
        <circle cx="12" cy="4" r="3.2" fill="#ff6b6b" />
      </g>
      <g>
        <circle cx="2" cy="-4" r="6" fill="#bfe3a0" stroke="#4f9a3a" strokeWidth="1.4" />
        <circle cx="2" cy="-4" r="2.4" fill="#e9f7d6" />
      </g>
    </g>
  );
}

function Bebida() {
  return (
    <g>
      <path d="M8 -6L18 -34" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
      <path d="M8 -6L18 -34" stroke="#e4002b" strokeWidth="2.4" strokeDasharray="4 4" strokeLinecap="round" />
      <path d="M-17 -14H17L12 24Q0 28 -12 24Z" fill="url(#bd-cup)" stroke="#8f0018" strokeWidth="1.4" />
      <path d="M-11 -2H11" stroke="#fff" strokeOpacity="0.75" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="0" cy="-14" rx="19" ry="5.5" fill="#f3f4f6" stroke="#cfd2d6" strokeWidth="1.2" />
      <ellipse cx="0" cy="-14" rx="13" ry="3" fill="#3b2218" opacity="0.85" />
    </g>
  );
}

function Crema({ color }: { color: string }) {
  return (
    <g>
      <circle r="14" fill="#fff" stroke="#dcdcdc" strokeWidth="1.2" />
      <circle r="10.5" fill={color} stroke="#000" strokeOpacity="0.12" />
      <path
        d="M-6 -2Q0 -8 6 -2"
        stroke="#fff"
        strokeOpacity="0.6"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

export function Food({ item }: { item: TrayItem }) {
  switch (item.kind) {
    case "pollo":
      return <Pollo />;
    case "papas":
      return <Papas />;
    case "ensalada":
      return <Ensalada />;
    case "bebida":
      return <Bebida />;
    case "crema":
      return <Crema color={item.color ?? "#fff"} />;
  }
}

/** Icono pequeño para las tarjetas de selección. */
export function FoodIcon({ item }: { item: TrayItem }) {
  return (
    <svg viewBox="-52 -48 104 96" className="h-full w-full" aria-hidden="true">
      <Food item={item} />
    </svg>
  );
}
