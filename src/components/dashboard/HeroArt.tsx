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

/** `bare` drops the rounded tile, for placing the art on a tinted panel. */
const Frame = ({ size, bare, children }: { size: number; bare?: boolean; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
    {!bare && <rect className={disc} x="0" y="0" width="64" height="64" rx="16" />}
    {children}
  </svg>
);

/** Wallet with a banknote peeking out and a coin stack: "money you have". */
export const LiquidAssetsArt = ({ size = 56, bare }: { size?: number; bare?: boolean }) => (
  <Frame size={size} bare={bare}>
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
export const SpendingArt = ({ size = 56, bare }: { size?: number; bare?: boolean }) => (
  <Frame size={size} bare={bare}>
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

/** Coins dropping into an open tray: "money coming in". */
export const IncomeArt = ({ size = 56, bare }: { size?: number; bare?: boolean }) => (
  <Frame size={size} bare={bare}>
    <path className={`${soft.replace("fill", "stroke")} fill-none`} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="M32 10v14m-6-6 6 6 6-6" />
    <circle className={coinEdge} cx="24.5" cy="30.5" r="5.5" />
    <circle className={coin} cx="24" cy="30" r="5" />
    <circle className={coinEdge} cx="40.5" cy="27.5" r="5.5" />
    <circle className={coin} cx="40" cy="27" r="5" />
    <path className={main} d="M10 34h11l3 5h16l3-5h11v12a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" />
    <path className={`${knock} fill-none`} strokeOpacity=".5" strokeWidth="1.8" strokeLinecap="round" d="M16 45h10" />
  </Frame>
);

/** Piggy bank with a coin going in: "money kept". */
export const SavingsArt = ({ size = 56, bare }: { size?: number; bare?: boolean }) => (
  <Frame size={size} bare={bare}>
    <circle className={coinEdge} cx="30.5" cy="12.5" r="5.5" />
    <circle className={coin} cx="30" cy="12" r="5" />
    <path className={`${soft.replace("fill", "stroke")} fill-none`} strokeWidth="2" strokeLinecap="round" d="M13 33c-3.5 0-4.5-3-2-4.5" />
    <rect className={main} x="18" y="42" width="6" height="8" rx="2" />
    <rect className={main} x="35" y="42" width="6" height="8" rx="2" />
    <path className={main} d="M23 23.5 27.5 17l3.5 6.5z" />
    <ellipse className={main} cx="30" cy="34" rx="17" ry="12.5" />
    <rect className={main} x="43" y="29" width="9" height="9" rx="3.5" />
    <circle className="fill-white/80 dark:fill-gray-900/70" cx="46.5" cy="33.5" r="1.1" />
    <circle className="fill-white/80 dark:fill-gray-900/70" cx="49.5" cy="33.5" r="1.1" />
    <circle className="fill-white dark:fill-gray-900" cx="39" cy="29.5" r="1.7" />
    <rect className="fill-white/80 dark:fill-gray-900/70" x="25" y="22.6" width="10" height="2.4" rx="1.2" />
  </Frame>
);

/** Two stacked cards: "spending on credit". */
export const CreditCardArt = ({ size = 56, bare }: { size?: number; bare?: boolean }) => (
  <Frame size={size} bare={bare}>
    <rect className={soft} x="18" y="13" width="34" height="23" rx="4" transform="rotate(8 35 24)" />
    <rect className={main} x="10" y="22" width="36" height="25" rx="4" />
    <rect className="fill-gray-900/25 dark:fill-black/30" x="10" y="28" width="36" height="5" />
    <rect className={coin} x="15" y="37" width="7" height="5" rx="1.2" />
    <path className={`${knock} fill-none`} strokeOpacity=".7" strokeWidth="1.8" strokeLinecap="round" d="M28 41h12" />
  </Frame>
);

/** Bill / calendar sheet with a check mark and coin badge: "scheduled bills". */
export const BillsArt = ({ size = 56, bare }: { size?: number; bare?: boolean }) => (
  <Frame size={size} bare={bare}>
    <rect className={soft} x="16" y="13" width="32" height="36" rx="5" />
    <rect className={main} x="12" y="17" width="34" height="34" rx="5" />
    <path className={paper} strokeWidth="1.2" d="M16 26h26v19a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z" />
    <rect className={knock} strokeWidth="2.2" x="20" y="13.5" width="0.1" height="5" rx="0.5" />
    <rect className={knock} strokeWidth="2.2" x="38" y="13.5" width="0.1" height="5" rx="0.5" />
    <path className={`${soft.replace("fill", "stroke")} fill-none`} strokeWidth="2" strokeLinecap="round" d="M21 32h13M21 38h9" />
    <circle className={coinEdge} cx="46.5" cy="45.5" r="7" />
    <circle className={coin} cx="46" cy="45" r="6.5" />
    <path
      className="fill-none stroke-amber-900/75 dark:stroke-amber-950/80"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="m43.2 45 2 2 3.8-4"
    />
  </Frame>
);

/** Rising bars with an upward growth arrow and coin: "projected wealth". */
export const InvestmentsArt = ({ size = 56, bare }: { size?: number; bare?: boolean }) => (
  <Frame size={size} bare={bare}>
    <rect className={soft} x="13" y="37" width="8" height="13" rx="2.5" />
    <rect className={soft} x="25" y="30" width="8" height="20" rx="2.5" />
    <rect className={main} x="37" y="22" width="8" height="28" rx="2.5" />
    <path
      className={`${main.replace("fill", "stroke")} fill-none`}
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M15 29 27 20l8 5 11-11m-6 0h6v6"
    />
    <circle className={coinEdge} cx="48.5" cy="44.5" r="7" />
    <circle className={coin} cx="48" cy="44" r="6.5" />
    <circle className="fill-none stroke-amber-600/70 dark:stroke-amber-500/70" strokeWidth="1.4" cx="48" cy="44" r="3.6" />
  </Frame>
);
