import type { CSSProperties, ReactNode } from "react";
import { ArrowDownLeft, Cloud, ShieldCheck } from "lucide-react";

const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

/** Positioned layer that fades/slides in once, then stays still. */
const Layer = ({
  className,
  enterDelay = 0,
  children,
}: {
  className: string;
  enterDelay?: number;
  children: ReactNode;
}) => (
  <div className={`auth-enter absolute ${className}`} style={delay(enterDelay)}>
    {children}
  </div>
);

const chipClass = "flex items-center gap-2.5 rounded-lg bg-white p-2.5 pr-3.5 shadow-[0_8px_24px_-6px_rgba(9,21,51,0.14)]";

const LIVE_DOT = (
  <span className="relative flex h-2 w-2">
    <span className="auth-ping absolute inset-0 rounded-full bg-emerald-300" />
    <span className="relative h-2 w-2 rounded-full bg-emerald-400" />
  </span>
);

/* ───────────────────────── Sign-in: live dashboard ───────────────────────── */

const LINE = "M0 70 C28 66 44 72 68 58 S108 38 134 46 S176 30 202 33 S244 16 268 12";
const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const DashboardIllustration = () => (
  <div aria-hidden="true" className="auth-illustration relative mx-auto h-[364px] w-full max-w-[380px] select-none">
    {/* Balance card */}
    <Layer className="left-0 right-8 top-[72px]" enterDelay={0.1}>
      <div className="rounded-xl bg-white p-4 shadow-[0_16px_40px_-12px_rgba(9,21,51,0.18)]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-gray-400">Total balance</span>
          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600">
            +12.4%
          </span>
        </div>
        <p className="mt-1 text-xl font-bold tracking-tight text-gray-900">Rp 48.250.000</p>
        <svg viewBox="0 0 280 90" className="mt-3 w-full overflow-visible">
          <defs>
            <linearGradient id="auth-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3069fe" stopOpacity="0.22" />
              <stop offset="1" stopColor="#3069fe" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[22, 46, 70].map((y) => (
            <line key={y} x1="0" x2="268" y1={y} y2={y} stroke="#f1f3f7" strokeWidth="1" />
          ))}
          <path className="auth-area-loop" d={`${LINE} L268 90 L0 90 Z`} fill="url(#auth-area)" />
          <path
            className="auth-draw-loop"
            d={LINE}
            pathLength={1}
            fill="none"
            stroke="#3069fe"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <g className="auth-dot-loop">
            <circle className="auth-ping" cx="268" cy="12" r="5" fill="#3069fe" />
            <circle cx="268" cy="12" r="4.5" fill="#fff" stroke="#3069fe" strokeWidth="2.5" />
          </g>
        </svg>
        <div className="mt-1.5 flex justify-between text-[9px] font-medium text-gray-300">
          {MONTHS.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </div>
    </Layer>

    {/* Income chip */}
    <Layer className="right-0 top-0" enterDelay={0.3}>
      <div className={chipClass}>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <ArrowDownLeft className="h-4 w-4" />
        </span>
        <div className="leading-tight">
          <p className="text-[10px] text-gray-400">Salary · today</p>
          <p className="text-[13px] font-semibold text-emerald-600">+Rp 8.500.000</p>
        </div>
      </div>
    </Layer>

    {/* Budget ring */}
    <Layer className="bottom-0 left-10" enterDelay={0.5}>
      <div className={chipClass}>
        <div className="relative h-11 w-11">
          <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
            <circle cx="22" cy="22" r="18" fill="none" stroke="#ebf1ff" strokeWidth="5" />
            <circle
              className="auth-ring-loop"
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="#3069fe"
              strokeWidth="5"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset="32"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-gray-900">
            68%
          </span>
        </div>
        <div className="leading-tight">
          <p className="text-[10px] text-gray-400">Food & drinks budget</p>
          <p className="text-[12px] font-semibold text-gray-900">
            Rp 2.040.000 <span className="font-normal text-gray-400">/ 3jt</span>
          </p>
        </div>
      </div>
    </Layer>

  </div>
);

/* ───────────────────────── Unlock: encrypted vault ───────────────────────── */

const TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

/** Dashed orbit with data blocks riding on it. Sizes in px, centred in the 300px stage. */
const Orbit = ({ size, spin, dots }: { size: number; spin: string; dots: { angle: number; className: string }[] }) => (
  <div
    className={`absolute left-1/2 top-1/2 ${spin}`}
    style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
  >
    <div className="absolute inset-0 rounded-full border border-dashed border-white/25" />
    {dots.map(({ angle, className }) => (
      <span
        key={angle}
        className={`absolute left-1/2 top-1/2 ${className}`}
        style={{ transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(${-size / 2}px)` }}
      />
    ))}
  </div>
);

export const VaultIllustration = () => (
  <div aria-hidden="true" className="auth-illustration relative mx-auto h-[300px] w-full max-w-[380px] select-none">
    <div className="auth-enter absolute inset-0" style={delay(0.1)}>
      <Orbit
        size={280}
        spin="auth-spin"
        dots={[
          { angle: 20, className: "h-2.5 w-2.5 rounded-[3px] bg-white" },
          { angle: 140, className: "h-2 w-2 rounded-full bg-primary-200" },
          { angle: 250, className: "h-2.5 w-2.5 rounded-[3px] bg-white/70" },
        ]}
      />
      <Orbit
        size={210}
        spin="auth-spin-rev"
        dots={[
          { angle: 80, className: "h-2 w-2 rounded-full bg-white" },
          { angle: 200, className: "h-2 w-2 rounded-[2px] bg-primary-200" },
          { angle: 310, className: "h-1.5 w-1.5 rounded-full bg-white/80" },
        ]}
      />
    </div>

    {/* Vault door */}
    <Layer className="left-1/2 top-1/2 -ml-[72px] -mt-[72px]">
      <div className="flex h-36 w-36 items-center justify-center rounded-2xl bg-white shadow-[0_16px_40px_-12px_rgba(9,21,51,0.2)]">
        <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-primary-50 ring-4 ring-primary-100">
          <svg viewBox="0 0 112 112" className="auth-spin-rev absolute inset-0 h-full w-full">
            {TICKS.map((a) => (
              <line
                key={a}
                x1="56"
                y1="6"
                x2="56"
                y2={a % 90 === 0 ? 15 : 11}
                stroke={a % 90 === 0 ? "#3069fe" : "#adc6ff"}
                strokeWidth={a % 90 === 0 ? 2.5 : 1.5}
                strokeLinecap="round"
                transform={`rotate(${a} 56 56)`}
              />
            ))}
          </svg>
          <svg viewBox="0 0 40 48" className="relative h-12 w-10">
            <path
              className="auth-shackle"
              d="M10 22 V14 a10 10 0 0 1 20 0 V22"
              fill="none"
              stroke="#3069fe"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <rect x="3" y="20" width="34" height="27" rx="6" fill="#3069fe" />
            <circle cx="20" cy="31" r="3.5" fill="#fff" />
            <rect x="18.5" y="32" width="3" height="7.5" rx="1.5" fill="#fff" />
          </svg>
        </div>
      </div>
    </Layer>

    {/* Encryption chip */}
    <Layer className="left-0 top-4" enterDelay={0.35}>
      <div className={chipClass}>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <ShieldCheck className="h-4 w-4" />
        </span>
        <div className="leading-tight">
          <p className="text-[10px] text-gray-400">Encryption</p>
          <p className="text-[13px] font-semibold text-gray-900">AES-256</p>
        </div>
      </div>
    </Layer>

    {/* Masked record */}
    <Layer className="bottom-2 right-0" enterDelay={0.55}>
      <div className={chipClass}>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-50 text-primary-500">
          <Cloud className="h-4 w-4" />
        </span>
        <div className="leading-tight">
          <p className="text-[10px] text-gray-400">Cloud backup</p>
          <p className="flex items-center gap-[3px] pt-1">
            {Array.from({ length: 8 }, (_, i) => (
              <span
                key={i}
                className="auth-blink h-1.5 w-1.5 rounded-full bg-gray-900"
                style={delay(i * 0.12)}
              />
            ))}
          </p>
        </div>
      </div>
    </Layer>

    {/* Status pill */}
    <Layer className="bottom-10 left-2" enterDelay={0.75}>
      <div className="flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-medium text-white ring-1 ring-white/25 backdrop-blur-sm">
        {LIVE_DOT}
        Encrypted on device
      </div>
    </Layer>
  </div>
);
