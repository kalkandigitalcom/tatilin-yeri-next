/* ===============================================================
   🌄 KALKO SAHNESİ — GÖKYÜZÜ + GÜNEŞ/AY + TEPELER (dekoratif)
   ===============================================================
   Tam ekran arka plan; içerik üstünde durur. Saf SVG/CSS, ağ yok.
   prefers-reduced-motion'da yıldız ışıltısı ve güneş nefesi durur.
   =============================================================== */

import { SCENES, type KalkoPhase } from "./kalko-scene";

const STARS: Array<[number, number, number]> = [
  [8, 10, 1.6], [16, 24, 1.1], [27, 8, 1.3], [35, 30, 0.9], [44, 14, 1.5], [52, 6, 1.0],
  [61, 22, 1.2], [69, 34, 0.9], [74, 9, 1.4], [88, 28, 1.1], [93, 12, 1.0], [5, 38, 0.9],
  [22, 44, 1.0], [57, 42, 0.8], [84, 46, 0.9], [39, 50, 0.8],
];

const CSS = `
.kalko-star{animation:kalkoTwinkle 3.4s ease-in-out infinite}
.kalko-star:nth-child(3n){animation-delay:1.1s}.kalko-star:nth-child(3n+1){animation-delay:2.2s}
.kalko-orb-glow{animation:kalkoOrb 6s ease-in-out infinite}
.kalko-cloud{animation:kalkoCloud 60s linear infinite}
@keyframes kalkoTwinkle{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes kalkoOrb{0%,100%{opacity:.75;transform:scale(1)}50%{opacity:1;transform:scale(1.08)}}
@keyframes kalkoCloud{from{transform:translateX(-30vw)}to{transform:translateX(130vw)}}
@media (prefers-reduced-motion:reduce){.kalko-star,.kalko-orb-glow,.kalko-cloud{animation:none}}
`;

export default function KalkoScene({ phase }: { phase: KalkoPhase }) {
  const s = SCENES[phase];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ background: s.sky }}>
      <style>{CSS}</style>

      {s.stars && (
        <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 100 100">
          {STARS.map(([x, y, r], i) => (
            <circle key={i} className="kalko-star" cx={x} cy={y} r={r * 0.22} fill="#fffbe6" />
          ))}
        </svg>
      )}

      {/* Güneş / ay */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${s.orb.x}%`, top: `${s.orb.y}%`, width: s.orb.r * 2, height: s.orb.r * 2 }}
      >
        <div
          className="kalko-orb-glow absolute -inset-10 rounded-full"
          style={{ background: `radial-gradient(circle, ${s.orb.glow} 0%, transparent 70%)` }}
        />
        {s.orb.moon ? (
          /* Hilal: gölge kendi içinde, gökyüzüne taşmaz. */
          <div
            className="absolute inset-0 rounded-full"
            style={{ boxShadow: `inset ${-Math.round(s.orb.r * 0.5)}px ${Math.round(s.orb.r * 0.12)}px 0 0 ${s.orb.color}` }}
          />
        ) : (
          <div className="absolute inset-0 rounded-full" style={{ background: s.orb.color }} />
        )}
      </div>

      {/* Gündüz bulutu */}
      {!s.night && (
        <svg className="kalko-cloud absolute top-[18%] left-0 h-14 w-40 opacity-80" viewBox="0 0 160 56">
          <path d="M20 46 Q6 46 8 34 Q10 22 26 24 Q30 8 50 10 Q66 2 78 16 Q96 10 104 26 Q124 24 126 38 Q128 48 114 48 Z" fill="#ffffff" />
        </svg>
      )}

      {/* Tepeler (arkadan öne) + servi ağaçları */}
      <svg className="absolute inset-x-0 bottom-0 h-[34vh] w-full" preserveAspectRatio="none" viewBox="0 0 1000 300">
        <path d="M0 120 Q160 40 330 110 T680 90 T1000 100 L1000 300 L0 300 Z" fill={s.hills[0]} />
        <path d="M0 180 Q220 110 450 170 T1000 150 L1000 300 L0 300 Z" fill={s.hills[1]} />
        <g fill={s.hills[2]}>
          <path d="M140 160 Q150 100 160 160 Z" />
          <path d="M172 168 Q180 118 188 168 Z" />
          <path d="M820 150 Q832 88 844 150 Z" />
          <path d="M852 156 Q860 108 868 156 Z" />
        </g>
        <path d="M0 240 Q260 200 520 236 T1000 226 L1000 300 L0 300 Z" fill={s.hills[2]} />
      </svg>
    </div>
  );
}
