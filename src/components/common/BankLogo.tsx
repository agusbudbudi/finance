import { useEffect, useState } from "react";

interface Brand {
  slug: string;
  match: RegExp;
  /** Brand colour, used for the tile behind white logos and for the initials fallback. */
  color: string;
  initials: string;
  /** Known file in /public/logos. Without it we try /logos/<slug>.svg|png|webp, so dropping a file in works. */
  file?: string;
  /** Logo is white → show it on the brand colour instead of a white tile. */
  onBrand?: boolean;
  /** Text colour for the initials fallback (default white). */
  ink?: string;
}

// Logos in /public/logos: BCA, Mandiri, GoPay, ShopeePay from each brand's official website;
// Jago, BRI, SeaBank, Permata, OVO, DANA from Wikimedia Commons (official sites blocked automated access).
// blu: white wordmark cut from the logo supplied by the user, shown on its teal tile (onBrand).
// *-icon files are the symbol cropped from the official wordmark so it stays legible at 14–20px.
const BRANDS: Brand[] = [
  { slug: "bca", match: /^bca\b/i, color: "#0060AF", initials: "BCA", file: "bca.svg", onBrand: true },
  { slug: "jago", match: /^jago\b/i, color: "#FDB02B", initials: "J", ink: "#1F2937", file: "jago-icon.png" },
  { slug: "mandiri", match: /^mandiri\b/i, color: "#003D79", initials: "M", file: "mandiri-icon.png", onBrand: true },
  { slug: "bri", match: /^bri\b/i, color: "#0A58C4", initials: "BRI", file: "bri-icon.png" },
  { slug: "seabank", match: /^sea\s?bank\b/i, color: "#EE6A11", initials: "S", file: "seabank-icon.png" },
  { slug: "blu", match: /^blu\b/i, color: "#54CED3", initials: "blu", file: "blu-icon.png", onBrand: true },
  { slug: "permata", match: /^permata\b/i, color: "#0066FF", initials: "P", file: "permata-icon.png" },
  { slug: "ovo", match: /^ovo\b/i, color: "#5B47A8", initials: "OVO", file: "ovo-icon.png", onBrand: true },
  { slug: "gopay", match: /^go\s?pay\b/i, color: "#00AED6", initials: "G", file: "gopay-icon.png" },
  { slug: "dana", match: /^dana\b/i, color: "#0A8FEE", initials: "D", file: "dana-icon.png" },
  { slug: "shopeepay", match: /^shopee\s?pay\b/i, color: "#EE4D2D", initials: "SP", file: "shopeepay-icon.svg" },
];

const findBrand = (name: string) => BRANDS.find((b) => b.match.test(name.trim()));

interface BankLogoProps {
  name: string; // bank / wallet / card name as stored, e.g. "BCA CC", "Mandiri Family"
  size?: number; // px
  className?: string;
  /** White single-colour mark with no tile — for use on dark surfaces (e.g. the card visual). */
  mono?: boolean;
}

export const BankLogo = ({ name, size = 20, className = "", mono = false }: BankLogoProps) => {
  const brand = findBrand(name);
  const candidates = brand
    ? brand.file
      ? [`/logos/${brand.file}`]
      : ["svg", "png", "webp"].map((ext) => `/logos/${brand.slug}.${ext}`)
    : [];
  const [attempt, setAttempt] = useState(0);
  useEffect(() => setAttempt(0), [name]);

  const src = candidates[attempt];
  const box = { width: size, height: size };
  const radius = Math.max(3, Math.round(size / 4));

  if (src) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${mono || brand?.onBrand ? "" : "bg-white ring-1 ring-inset ring-gray-200 dark:ring-gray-700"} ${className}`}
        style={{ ...box, borderRadius: radius, backgroundColor: !mono && brand?.onBrand ? brand.color : undefined }}
        title={name}
        aria-hidden="true"
      >
        <img
          src={src}
          alt=""
          onError={() => setAttempt((a) => a + 1)}
          className={`h-full w-full object-contain ${mono ? "brightness-0 invert" : ""}`}
          style={{ padding: mono ? 0 : Math.max(1, Math.round(size * 0.12)) }}
          draggable={false}
        />
      </span>
    );
  }

  // Fallback: brand-coloured tile with initials (or neutral tile for unknown banks).
  const initials = brand?.initials ?? name.trim().slice(0, 2).toUpperCase();
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-bold leading-none ${brand ? "" : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-200"} ${className}`}
      style={{
        ...box,
        borderRadius: radius,
        backgroundColor: mono ? "rgba(255,255,255,0.15)" : brand?.color,
        color: mono ? "#FFFFFF" : brand ? brand.ink ?? "#FFFFFF" : undefined,
        fontSize: Math.max(7, Math.round(size * (initials.length > 2 ? 0.32 : 0.42))),
      }}
      title={name}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
};
