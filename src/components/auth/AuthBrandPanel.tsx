import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface AuthBrandPanelProps {
  headline: string;
  description: string;
  features: { icon: LucideIcon; label: string }[];
  illustration?: ReactNode;
}

/** Left-hand brand panel shared by the sign-in and unlock-vault screens (desktop only). */
export const AuthBrandPanel = ({ headline, description, features, illustration }: AuthBrandPanelProps) => (
  <div className="relative hidden flex-col justify-between overflow-hidden bg-primary-500 p-10 text-white lg:flex lg:w-[44%]">
    {/* Oversized logo mark as background motif */}
    <img
      src="/finance-logo.png"
      alt=""
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-24 -right-24 h-[26rem] w-[26rem] opacity-[0.12] brightness-0 invert"
    />

    <div className="relative flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
        <img src="/finance-logo.png" alt="Fidom" className="h-6 w-6 object-contain" />
      </div>
      <span className="text-lg font-bold tracking-tight">Fidom</span>
    </div>

    <div className="relative space-y-8">
      {illustration && <div className="[@media(max-height:680px)]:hidden">{illustration}</div>}
      <div className="max-w-sm space-y-3">
        <h1 className="text-3xl font-bold leading-tight tracking-tight">{headline}</h1>
        <p className="text-sm leading-relaxed text-primary-100">{description}</p>
      </div>
      <ul className="space-y-3 [@media(max-height:860px)]:hidden">
        {features.map(({ icon: Icon, label }) => (
          <li key={label} className="flex items-center gap-3 text-sm font-medium">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Icon className="h-4 w-4" />
            </span>
            {label}
          </li>
        ))}
      </ul>
    </div>

    <p className="relative text-xs text-primary-200">Secure · Private · Always yours</p>
  </div>
);

/** Logo + wordmark shown above the form on small screens. */
export const AuthMobileBrand = () => (
  <div className="flex items-center gap-2.5 lg:hidden">
    <img src="/finance-logo.png" alt="Fidom" className="h-8 w-8 object-contain" />
    <span className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">Fidom</span>
  </div>
);
