import type { ReactNode } from "react";

/**
 * Small duotone illustrations for the Home summary card. Same palette and language as the
 * empty-state illustrations (soft disc, brand-blue body, light tints, white knock-outs),
 * with an amber coin accent. Tailwind classes, so dark mode follows automatically.
 */
const disc = "fill-primary-50 dark:fill-primary-900/30";
const main = "fill-primary-500 dark:fill-primary-400";
const soft = "fill-primary-200 dark:fill-primary-800";
const paper = "fill-white stroke-primary-100 dark:fill-gray-800 dark:stroke-gray-700";
const coin = "fill-amber-400 dark:fill-amber-300";
const coinEdge = "fill-amber-500 dark:fill-amber-400";
const knock = "stroke-white dark:stroke-gray-900";

const Frame = ({ size, children }: { size: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
    <rect className={disc} x="0" y="0" width="64" height="64" rx="16" />
    {children}
  </svg>
);

/** Wallet with a banknote peeking out and a coin stack: "money you have". */
export const LiquidAssetsArt = ({ size = 56 }: { size?: number }) => (
  <Frame size={size}>
    <rect className={soft} x="15" y="15" width="28" height="15" rx="3" transform="rotate(-10 29 22)" />
    <rect className={main} x="10" y="22" width="36" height="27" rx="6" />
    <rect className={paper} strokeWidth="1.2" x="34" y="30" width="14" height="10" rx="5" />
    <circle className={main} cx="39.5" cy="35" r="2" />
    <path className={`${knock} fill-none`} strokeOpacity=".45" strokeWidth="1.6" strokeLinecap="round" d="M15 29h12" />
    {/* coin stack */}
    <ellipse className={coinEdge} cx="47" cy="50" rx="8" ry="3" />
    <rect className={coinEdge} x="39" y="45" width="16" height="5" />
    <ellipse className={coin} cx="47" cy="45" rx="8" ry="3" />
    <ellipse className={coinEdge} cx="47" cy="44" rx="8" ry="3" />
    <rect className={coinEdge} x="39" y="39.5" width="16" height="4.5" />
    <ellipse className={coin} cx="47" cy="39.5" rx="8" ry="3" />
  </Frame>
);

/** Shopping bag with a receipt and a coin heading out: "money going out". */
export const SpendingArt = ({ size = 56 }: { size?: number }) => (
  <Frame size={size}>
    <path className={paper} strokeWidth="1.2" d="M33 12h14a2 2 0 0 1 2 2v20l-3-1.8-3 1.8-3-1.8-3 1.8-3-1.8-3 1.8V14a2 2 0 0 1 2-2z" />
    <path className={`${soft.replace("fill", "stroke")} fill-none`} strokeWidth="2" strokeLinecap="round" d="M36 19h8M36 24h6" />
    <path className={`fill-none stroke-primary-700 dark:stroke-primary-300`} strokeWidth="2.2" strokeLinecap="round" d="M19 27v-3a6 6 0 0 1 12 0v3" />
    <path className={main} d="M12 26h26l-2 22a3 3 0 0 1-3 2.7H17a3 3 0 0 1-3-2.7z" />
    <path className={`${knock} fill-none`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M25 33v9m-3.5-3.5L25 42l3.5-3.5" />
    {/* coin leaving */}
    <circle className={coinEdge} cx="47.5" cy="45.5" r="7" />
    <circle className={coin} cx="47" cy="45" r="6.5" />
    <circle className="fill-none stroke-amber-600/70 dark:stroke-amber-500/70" strokeWidth="1.4" cx="47" cy="45" r="3.6" />
  </Frame>
);
