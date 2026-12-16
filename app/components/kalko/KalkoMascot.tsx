/* ===============================================================
   🏠 KALKO — MASKOT (SAF SVG + CSS, BAĞIMLILIKSIZ)
   ===============================================================
   Kalkan Digital AI'ın maskotu: çatılı, canlı küçük bir villa.
   Pencereler göz, panjurlar kulak, çatı şapka, baca düşünce balonu.
   Kapıdaki numara plakası bir kalkan (Kalkan Digital "K").

   • Görsel durum yalnız prop'larla belirlenir (hook yok, ağ yok):
       mood      → idle | listen | think | talk | found | sad | ouch
       lookX/Y   → göz bebeği yönü (-1..1), çağıran fareden/yazıdan verir
       mouth     → konuşurken ağız açıklığı (0..1), ses modülü verir
       accent    → acentanın marka rengi (çatı, panjur, kapı)
   • Animasyonlar (sallanma, göz kırpma, baca dumanı, zıplama) CSS;
     prefers-reduced-motion'da durur.
   • Bileşen başka sitelere taşınabilsin diye proje bağımlılığı yoktur.
   =============================================================== */

export type KalkoMood = "idle" | "listen" | "think" | "talk" | "found" | "sad" | "ouch";

export type KalkoMascotProps = {
  mood?: KalkoMood;
  accent?: string;
  /** Piksel genişlik; yükseklik oranla hesaplanır. */
  size?: number;
  lookX?: number;
  lookY?: number;
  /** 0..1 — yalnız mood "talk" iken kullanılır. */
  mouth?: number;
  /** Ekran okuyucu etiketi; verilmezse SVG dekoratif sayılır. */
  label?: string;
  className?: string;
  /** Gece: pencereler ışık yakar. */
  night?: boolean;
  /** Çatı ilerlemesi (alttan üste: bölge, kişi, tarih, özellik). Verilmezse çatı tam. */
  roofTiles?: readonly [boolean, boolean, boolean, boolean];
  /** Villa bulundu: kapı açık, içeriden ışık. */
  doorOpen?: boolean;
  /** Ararken bir yandan öbür yana koşar. */
  running?: boolean;
};

import { useId } from "react";

const INK = "#1d1b33";
const ROOF_D = "M42 104 L130 28 L218 104 Q220 114 208 114 L52 114 Q40 114 42 104 Z";
/** Kiremit sıraları, alttan üste: bölge, kişi, tarih, özellik. */
const ROOF_BANDS: ReadonlyArray<{ y: number; h: number }> = [
  { y: 92, h: 24 },
  { y: 72, h: 20 },
  { y: 52, h: 20 },
  { y: 20, h: 32 },
];
const WALL = "#fff6e8";

function darken(hex: string, f = 0.7): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return INK;
  const n = parseInt(m[1], 16);
  const c = (v: number) => Math.max(0, Math.round(v * f)).toString(16).padStart(2, "0");
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Pose = { armL: string; hl: [number, number]; armR: string; hr: [number, number] };
const ARM_L_IDLE = { armL: "M64 156 Q44 168 40 190", hl: [39, 196] as [number, number] };
const POSES: Record<KalkoMood, Pose> = {
  idle: { ...ARM_L_IDLE, armR: "M196 152 Q222 134 226 110", hr: [227, 102] },
  listen: { ...ARM_L_IDLE, armR: "M196 152 Q218 142 214 120", hr: [212, 114] },
  think: { ...ARM_L_IDLE, armR: "M196 162 Q192 188 164 180", hr: [158, 178] },
  talk: { ...ARM_L_IDLE, armR: "M196 154 Q224 154 236 136", hr: [238, 130] },
  found: { armL: "M64 152 Q40 130 36 102", hl: [35, 94], armR: "M196 152 Q222 134 226 110", hr: [227, 102] },
  sad: { armL: "M64 162 Q54 182 56 202", hl: [56, 208], armR: "M196 162 Q206 182 204 202", hr: [204, 208] },
  ouch: { armL: "M64 150 Q46 128 70 112", hl: [74, 108], armR: "M196 150 Q214 128 190 112", hr: [186, 108] },
};

const MOUTHS: Partial<Record<KalkoMood, { d: string; fill: boolean }>> = {
  idle: { d: "M116 166 Q130 178 144 166", fill: false },
  listen: { d: "M125 170 Q130 164 135 170 Q130 177 125 170 Z", fill: true },
  think: { d: "M120 172 L140 168", fill: false },
  found: { d: "M112 162 Q130 188 148 162 Z", fill: true },
  sad: { d: "M118 176 Q130 166 142 176", fill: false },
  ouch: { d: "M116 172 L122 166 L128 172 L134 166 L140 172 L146 166", fill: false },
};

const CSS = `
.kalko-svg{overflow:visible}
.kalko-bob{animation:kalkoBob 2.8s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.kalko-svg[data-mood="found"] .kalko-bob{animation:kalkoJump .7s cubic-bezier(.3,.7,.4,1) 2}
.kalko-svg[data-mood="ouch"] .kalko-bob{animation:kalkoShake .35s ease-in-out 2}
.kalko-svg[data-mood="talk"] .kalko-bob{animation-duration:1.4s}
.kalko-lid{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0);animation:kalkoBlink 5.2s infinite}
.kalko-svg[data-mood="found"] .kalko-lid,.kalko-svg[data-mood="ouch"] .kalko-lid{display:none}
.kalko-roof{transition:transform .35s cubic-bezier(.3,.7,.4,1.4);transform-box:view-box}
.kalko-shutter{transition:transform .3s ease;transform-box:fill-box}
.kalko-puff{animation:kalkoPuff 1.8s ease-out infinite;transform-box:fill-box;transform-origin:50% 50%}
.kalko-puff:nth-child(2){animation-delay:.6s}.kalko-puff:nth-child(3){animation-delay:1.2s}
.kalko-confetti rect,.kalko-confetti circle{animation:kalkoConfetti 1.2s ease-out both}
@keyframes kalkoBob{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-4px) scaleY(1.01)}}
@keyframes kalkoJump{0%,100%{transform:translateY(0)}40%{transform:translateY(-22px)}70%{transform:translateY(0) scaleY(.94)}}
@keyframes kalkoShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px) rotate(-2deg)}75%{transform:translateX(5px) rotate(2deg)}}
@keyframes kalkoBlink{0%,92%,100%{transform:scaleY(0)}95%{transform:scaleY(1)}}
@keyframes kalkoPuff{0%{opacity:0;transform:translateY(8px) scale(.6)}30%{opacity:1}100%{opacity:0;transform:translateY(-18px) scale(1.2)}}
@keyframes kalkoConfetti{0%{opacity:0;transform:translateY(20px)}30%{opacity:1}100%{opacity:1;transform:translateY(0)}}
.kalko-tile{transform-box:fill-box;transform-origin:50% 100%;animation:kalkoTile .5s cubic-bezier(.3,1.6,.5,1) both}
.kalko-svg[data-run="1"] .kalko-runner{animation:kalkoRun 1.3s ease-in-out infinite}
.kalko-leg{transform-box:view-box}
.kalko-svg[data-run="1"] .kalko-leg-l{transform-origin:110px 210px;animation:kalkoLeg .28s ease-in-out infinite alternate}
.kalko-svg[data-run="1"] .kalko-leg-r{transform-origin:150px 210px;animation:kalkoLeg .28s ease-in-out infinite alternate-reverse}
.kalko-door-glow{animation:kalkoGlow 1.6s ease-in-out infinite}
@keyframes kalkoTile{0%{opacity:0;transform:translateY(-14px) scaleY(.4)}100%{opacity:1;transform:none}}
@keyframes kalkoRun{0%,100%{transform:translateX(-26px)}50%{transform:translateX(26px)}}
@keyframes kalkoLeg{from{transform:rotate(-20deg)}to{transform:rotate(20deg)}}
@keyframes kalkoGlow{0%,100%{opacity:.55}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.kalko-tile,.kalko-door-glow,.kalko-leg-l,.kalko-leg-r{animation:none!important}.kalko-svg[data-run="1"] .kalko-runner{animation:none}.kalko-bob,.kalko-lid,.kalko-puff,.kalko-confetti rect,.kalko-confetti circle{animation:none!important}.kalko-roof,.kalko-shutter{transition:none}}
`;

export default function KalkoMascot({
  mood = "idle",
  accent = "#e2683c",
  size = 260,
  lookX = 0,
  lookY = 0,
  mouth = 0,
  label,
  className,
  night = false,
  roofTiles,
  doorOpen = false,
  running = false,
}: KalkoMascotProps) {
  const dark = darken(accent);
  const clipId = `kalko-roof-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const windowFill = night ? "#ffe08a" : "#fff";
  const pose = POSES[mood];
  /* Göz bebekleri pencerenin içinde belirgin kayar; gövde de bakılan yöne hafifçe eğilir. */
  const lx = clamp(lookX, -1, 1) * 9;
  const ly = clamp(lookY, -1, 1) * 8 + (mood === "think" ? -8 : mood === "sad" ? 6 : 0);
  const lean = `rotate(${(clamp(lookX, -1, 1) * 4).toFixed(2)} 130 236)`;
  const happy = mood === "found";
  const squint = mood === "ouch";
  const roof =
    mood === "found"
      ? "translate(0 -18) rotate(6 130 70)"
      : mood === "sad"
        ? "rotate(-8 130 110) translate(0 4)"
        : mood === "ouch"
          ? "translate(0 -10) rotate(-4 130 70)"
          : "translate(0 0)";
  const open = clamp(mouth, 0, 1);
  const m = MOUTHS[mood];
  /* Düşünürken el çeneye gelir: kollar duvarın önünde çizilir. */
  const armsInFront = mood === "think";
  const armsJsx = (
    <>
      <path d={pose.armL} fill="none" stroke={INK} strokeWidth="20" strokeLinecap="round" />
      <path d={pose.armR} fill="none" stroke={INK} strokeWidth="20" strokeLinecap="round" />
      <path d={pose.armL} fill="none" stroke={WALL} strokeWidth="11" strokeLinecap="round" />
      <path d={pose.armR} fill="none" stroke={WALL} strokeWidth="11" strokeLinecap="round" />
      <circle cx={pose.hl[0]} cy={pose.hl[1]} r="10" fill={WALL} stroke={INK} strokeWidth="4" />
      <circle cx={pose.hr[0]} cy={pose.hr[1]} r="10" fill={WALL} stroke={INK} strokeWidth="4" />
    </>
  );

  return (
    <svg
      className={["kalko-svg", className].filter(Boolean).join(" ")}
      data-mood={mood}
      data-run={running ? "1" : "0"}
      width={size}
      height={Math.round((size * 250) / 260)}
      viewBox="0 0 260 250"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <style>{CSS}</style>
      <ellipse cx="130" cy="240" rx={mood === "found" ? 64 : 80} ry="8" fill={INK} opacity="0.12" />

      {mood === "found" && (
        <g className="kalko-confetti">
          <rect x="26" y="40" width="10" height="16" fill="#ffd23f" transform="rotate(-20 31 48)" />
          <rect x="222" y="40" width="10" height="16" fill="#ff4f6d" transform="rotate(25 227 48)" />
          <rect x="54" y="10" width="8" height="14" fill="#2bd17e" transform="rotate(40 58 17)" />
          <rect x="200" y="8" width="8" height="14" fill="#1e8fff" transform="rotate(-35 204 15)" />
          <circle cx="240" cy="86" r="5" fill="#2bd17e" />
          <circle cx="18" cy="90" r="5" fill="#ff4f6d" />
        </g>
      )}

      <g className="kalko-runner">
      <g transform={lean}>
      <g className="kalko-bob">
        <path className="kalko-leg kalko-leg-l" d="M110 210 L106 230" stroke={INK} strokeWidth="7" strokeLinecap="round" />
        <path className="kalko-leg kalko-leg-r" d="M150 210 L154 230" stroke={INK} strokeWidth="7" strokeLinecap="round" />
        <path
          d="M92 236 Q92 224 108 226 L112 236 Z M168 236 Q168 224 152 226 L148 236 Z"
          fill="#fff"
          stroke={INK}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {!armsInFront && armsJsx}

        <rect x="62" y="96" width="136" height="116" rx="18" fill={WALL} stroke={INK} strokeWidth="5" />

        <rect
          className="kalko-shutter"
          style={{ transformOrigin: "100% 0", transform: mood === "listen" ? "rotate(-28deg)" : undefined }}
          x="68" y="120" width="13" height="38" rx="3" fill={accent} stroke={INK} strokeWidth="3.5"
        />
        <rect
          className="kalko-shutter"
          style={{ transformOrigin: "0 0", transform: mood === "listen" ? "rotate(28deg)" : undefined }}
          x="179" y="120" width="13" height="38" rx="3" fill={accent} stroke={INK} strokeWidth="3.5"
        />

        {night && (
          <>
            <rect x="76" y="112" width="52" height="54" rx="16" fill="#ffd23f" opacity="0.35" />
            <rect x="132" y="112" width="52" height="54" rx="16" fill="#ffd23f" opacity="0.35" />
          </>
        )}
        <rect x="84" y="120" width="36" height="38" rx="9" fill={windowFill} stroke={INK} strokeWidth="4" />
        <rect x="140" y="120" width="36" height="38" rx="9" fill={windowFill} stroke={INK} strokeWidth="4" />
        {happy ? (
          <path
            d="M92 144 Q102 128 112 144 M148 144 Q158 128 168 144"
            fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round"
          />
        ) : squint ? (
          <path
            d="M92 132 L110 140 L92 148 M168 132 L150 140 L168 148"
            fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
          />
        ) : (
          <>
            <circle cx={102 + lx} cy={140 + ly} r="8" fill={INK} />
            <circle cx={158 + lx} cy={140 + ly} r="8" fill={INK} />
            <circle cx={105 + lx} cy={136 + ly} r="2.8" fill="#fff" />
            <circle cx={161 + lx} cy={136 + ly} r="2.8" fill="#fff" />
          </>
        )}
        {mood === "sad" && (
          <>
            <rect x="86" y="122" width="32" height="16" rx="6" fill={accent} stroke={INK} strokeWidth="3" />
            <rect x="142" y="122" width="32" height="16" rx="6" fill={accent} stroke={INK} strokeWidth="3" />
          </>
        )}
        <rect className="kalko-lid" x="86" y="122" width="32" height="34" rx="7" fill={accent} />
        <rect className="kalko-lid" x="142" y="122" width="32" height="34" rx="7" fill={accent} />

        <ellipse cx="88" cy="168" rx="8" ry="5" fill="#ff8fa3" opacity="0.75" />
        <ellipse cx="172" cy="168" rx="8" ry="5" fill="#ff8fa3" opacity="0.75" />

        {mood === "talk" ? (
          <g>
            <ellipse cx="130" cy="173" rx={10 + open * 7} ry={2 + open * 13} fill={INK} />
            {open > 0.4 && <ellipse cx="130" cy={176 + open * 7} rx={5 + open * 3} ry={1.5 + open * 4} fill="#ff8fa3" />}
          </g>
        ) : m ? (
          <path
            d={m.d}
            fill={m.fill ? INK : "none"}
            stroke={INK}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {mood === "found" && <path d="M122 175 Q130 170 138 175 Q135 181 130 181 Q125 181 122 175 Z" fill="#ff8fa3" />}

        {armsInFront && armsJsx}

        {doorOpen ? (
          <>
            <path d="M118 212 L118 196 Q130 186 142 196 L142 212 Z" fill={INK} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path className="kalko-door-glow" d="M121 212 L121 198 Q130 191 139 198 L139 212 Z" fill="#ffd23f" />
            <path d="M142 212 L142 196 L153 191 L153 217 Z" fill={dark} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <path d="M118 212 L118 196 Q130 186 142 196 L142 212 Z" fill={dark} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M130 196 L138 199 L138 204 Q138 209 130 212 Q122 209 122 204 L122 199 Z" fill="#ffd23f" stroke={INK} strokeWidth="2" />
            <text x="130" y="208" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="9" fontWeight="800" fill={INK}>
              K
            </text>
          </>
        )}

        <g className="kalko-roof" transform={roof}>
          <rect x="164" y="40" width="18" height="34" fill={dark} stroke={INK} strokeWidth="4" />
          {roofTiles ? (
            <>
              <defs>
                <clipPath id={clipId}>
                  <path d={ROOF_D} />
                </clipPath>
              </defs>
              {/* Eksik kiremitler: açık zemin + silik çizgi; tamamlananlar acenta renginde yerine oturur. */}
              <path d={ROOF_D} fill="#ffffff" fillOpacity="0.55" />
              <g clipPath={`url(#${clipId})`}>
                {ROOF_BANDS.map((b, i) =>
                  roofTiles[i] ? <rect key={i} className="kalko-tile" x="36" y={b.y} width="188" height={b.h} fill={accent} /> : null
                )}
              </g>
              <path d="M66 96 L194 96 M88 78 L172 78 M110 60 L150 60" stroke={INK} strokeOpacity="0.25" strokeWidth="3" strokeDasharray="6 5" strokeLinecap="round" />
              <path d={ROOF_D} fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            </>
          ) : (
            <>
              <path d={ROOF_D} fill={accent} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
              <path d="M66 96 L194 96 M88 78 L172 78 M110 60 L150 60" stroke={dark} strokeWidth="4" strokeLinecap="round" />
            </>
          )}
        </g>
      </g>
      </g>
      </g>

      {mood === "think" && (
        <g fill="#fff" stroke={INK} strokeWidth="3.5">
          <circle className="kalko-puff" cx="178" cy="26" r="8" />
          <circle className="kalko-puff" cx="196" cy="14" r="11" />
          <circle className="kalko-puff" cx="220" cy="8" r="7" />
        </g>
      )}
      {mood === "listen" && (
        <path
          d="M228 118 Q238 136 228 154 M238 110 Q254 136 238 162"
          fill="none" stroke="#1e8fff" strokeWidth="4" strokeLinecap="round"
        />
      )}
      {mood === "sad" && (
        <path d="M200 112 Q206 100 212 112 Q212 120 206 120 Q200 120 200 112 Z" fill="#7fd0ff" stroke={INK} strokeWidth="3" />
      )}
      {mood === "ouch" && (
        <path d="M36 44 L48 56 M48 44 L36 56 M212 40 L224 52 M224 40 L212 52" stroke="#ff4f6d" strokeWidth="4" strokeLinecap="round" />
      )}
    </svg>
  );
}
