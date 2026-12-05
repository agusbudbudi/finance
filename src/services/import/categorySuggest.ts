import { SimpleModeConfig, SimpleTransaction } from "../../types/simpleTransaction";

export interface CategoryGuess {
  category: string;
  subCategory: string;
  reason: "history" | "merchant" | "notes" | "pocket";
}

interface Input {
  type: "expense" | "income";
  text: string; // merchant + notes, used for matching
  merchant: string;
  pocket?: string;
  time?: string; // HH:mm, helps pick lunch vs dinner
}

// Keyword → [category, sub category]. Sub categories must exist in simple-mode-config.json.
const MERCHANT_RULES: [RegExp, string, string][] = [
  [/\bgrab\b|grabcar|grabbike/i, "Transportation", "Grab"],
  [/gojek|gocar|goride/i, "Transportation", "Gojek"],
  [/\btol\b|toll|e-?toll|jasa marga/i, "Transportation", "Toll"],
  [/pertamina|shell|bp akr|spbu|bensin/i, "Transportation", "Bensin"],
  [/parkir|parking/i, "Transportation", "Parkir"],
  [/krl|mrt|lrt|commuter|transjakarta/i, "Transportation", "KRL / MRT"],
  [/grabfood|gofood|shopeefood/i, "Food & Beverage", "Delivery"],
  [/kopi|coffee|starbucks|janji jiwa|fore\b|kenangan/i, "Food & Beverage", "Kopi"],
  [/netflix/i, "Entertainment", "Netflix"],
  [/spotify/i, "Entertainment", "Spotify"],
  [/youtube/i, "Entertainment", "YouTube Premium"],
  [/cgv|xxi|cinepolis|bioskop/i, "Entertainment", "Bioskop"],
  [/pln|listrik/i, "Utilities", "Listrik"],
  [/indihome|biznet|first media|myrepublic|internet/i, "Utilities", "Internet"],
  [/pdam/i, "Utilities", "Air"],
  [/telkomsel|indosat|xl axiata|smartfren|pulsa/i, "Utilities", "Telepon"],
  [/apotek|kimia farma|guardian|century/i, "Health", "Apotek"],
  [/indomaret|alfamart|alfamidi/i, "Groceries", "Supermarket"],
  [/superindo|hypermart|transmart|lotte|ranch market|hero\b/i, "Groceries", "Supermarket"],
  [/tokopedia|shopee|lazada|blibli|tiktok shop/i, "Shopping", "Lainnya"],
  [/traveloka|tiket\.com|agoda|airasia|garuda|lion air|citilink/i, "Travel", "Tiket"],
  [/biaya admin|admin fee|bank fee/i, "Admin Fee", "Bank Fee"],
  // BCA e-statements truncate merchant names and use their own fee wording.
  [/\bidm\b|indoma(ret)?\b/i, "Groceries", "Supermarket"],
  [/\balfa(mart|midi)?\b|\bsat\b|sumber alfaria/i, "Groceries", "Supermarket"],
  [/\bfmi\b|familymart|lawson|circle k/i, "Food & Beverage", "Snack"],
  [/biaya adm|biaya txn|bi-fast transfer fee|bif biaya/i, "Admin Fee", "Bank Fee"],
  [/pajak bunga|koreksi bunga/i, "Admin Fee", "Bank Fee"],
];

// Income keywords (statement credits).
const INCOME_RULES: [RegExp, string, string][] = [
  [/cashback/i, "Other", "Cashback"],
  [/refund|pengembalian/i, "Other", "Refund"],
  [/\bbunga\b|interest/i, "Investment", "Interest"],
  [/gaji|payroll|salary/i, "Salary", "Main Job"],
];

/** "9:30" → 9. String comparison would put "9:30" after "16:00". */
const hourOf = (time?: string) => (time ? parseInt(time.split(":")[0], 10) : NaN);

const NOTE_RULES: [RegExp, (time?: string) => [string, string]][] = [
  [/sarapan|breakfast/i, () => ["Food & Beverage", "Sarapan"]],
  [/makan|lunch|dinner|padang|warteg|bakso|nasi|ayam|sate|resto/i, (t) => ["Food & Beverage", hourOf(t) < 16 ? "Makan Siang" : "Makan Malam"]],
  [/snack|jajan/i, () => ["Food & Beverage", "Snack"]],
  [/kopi|coffee|ngopi/i, () => ["Food & Beverage", "Kopi"]],
  [/belanja bulanan|groceries|pasar/i, () => ["Groceries", "Bulanan"]],
  [/obat|dokter/i, () => ["Health", "Dokter"]],
  [/gym/i, () => ["Health", "Gym"]],
];

// Jago pockets the user uses as envelopes → a sensible default category.
const POCKET_RULES: [RegExp, string, string][] = [
  [/transport/i, "Transportation", "Grab"],
  [/belanja|shopping/i, "Shopping", "Lainnya"],
  [/tagihan|bill/i, "Utilities", "Listrik"],
  [/ngopi|coffee/i, "Food & Beverage", "Kopi"],
];

const valid = (config: SimpleModeConfig | null, type: "expense" | "income", cat: string, sub: string) => {
  if (!config) return true;
  const map = type === "income" ? config.incomeCategories : config.categories;
  return !!map[cat]?.includes(sub);
};

const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

interface HistoryEntry {
  type: "expense" | "income";
  text: string;
  category: string;
  subCategory: string;
}

// Normalise the history once per transactions array (not once per imported row).
const historyCache = new WeakMap<SimpleTransaction[], HistoryEntry[]>();
const historyIndex = (history: SimpleTransaction[]): HistoryEntry[] => {
  let idx = historyCache.get(history);
  if (!idx) {
    idx = history
      .filter((t) => t.category && t.subCategory)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((t) => ({
        type: (t.type || "expense") as "expense" | "income",
        text: normalise(`${t.description} ${t.subCategory}`),
        category: t.category,
        subCategory: t.subCategory,
      }));
    historyCache.set(history, idx);
  }
  return idx;
};

/**
 * Suggest a category for an imported transaction.
 * Priority: what you chose before for the same merchant → merchant keywords → note keywords → pocket.
 */
export const suggestCategory = (input: Input, history: SimpleTransaction[], config: SimpleModeConfig | null): CategoryGuess | null => {
  const merchant = normalise(input.merchant);

  // 1. History: most recent transaction of the same type whose description contains this merchant.
  if (merchant.length >= 3) {
    const hit = historyIndex(history).find((t) => t.type === input.type && t.text.includes(merchant));
    if (hit && valid(config, input.type, hit.category, hit.subCategory))
      return { category: hit.category, subCategory: hit.subCategory, reason: "history" };
  }

  if (input.type === "income") {
    for (const [re, cat, sub] of INCOME_RULES)
      if (re.test(input.text) && valid(config, "income", cat, sub)) return { category: cat, subCategory: sub, reason: "notes" };
    return null;
  }

  for (const [re, cat, sub] of MERCHANT_RULES)
    if (re.test(input.merchant) && valid(config, "expense", cat, sub)) return { category: cat, subCategory: sub, reason: "merchant" };

  for (const [re, pick] of NOTE_RULES)
    if (re.test(input.text)) {
      const [cat, sub] = pick(input.time);
      if (valid(config, "expense", cat, sub)) return { category: cat, subCategory: sub, reason: "notes" };
    }

  if (input.pocket)
    for (const [re, cat, sub] of POCKET_RULES)
      if (re.test(input.pocket) && valid(config, "expense", cat, sub)) return { category: cat, subCategory: sub, reason: "pocket" };

  return null;
};
