import { SimpleModeConfig, SimpleTransaction } from "../../types/simpleTransaction";

export interface CategoryGuess {
  category: string;
  subCategory: string;
  reason: "history" | "merchant" | "notes" | "pocket" | "own-account" | "card-payment";
}

interface Input {
  type: "expense" | "income";
  text: string; // merchant + notes, used for matching
  merchant: string;
  pocket?: string;
  time?: string; // HH:mm, helps pick lunch vs dinner
  /** The bank's transaction type, e.g. "KARTU KREDIT", "TRSF E-BANKING DB". */
  bankType?: string;
  /** Account holder's name (profile). A transfer to/from this name is money moving between own accounts. */
  ownName?: string;
}

/**
 * True when the counterparty is the user themself: every word of the profile name (2+ letters)
 * appears in the counterparty, e.g. "AGUS BUDIMAN" in "TRSF E-BANKING AGUS BUDIMAN".
 * A single name under 5 letters, or the default "User", never matches.
 */
export const isOwnName = (counterparty: string, ownName?: string): boolean => {
  if (!ownName) return false;
  const words = normalise(ownName).split(" ").filter((w) => w.length >= 2);
  // A lone short first name ("Agus") matches too many other people; need two words or a long single name.
  if (words.length === 0 || words.join(" ") === "user" || (words.length === 1 && words[0].length < 5)) return false;
  const text = ` ${normalise(counterparty)} `;
  return words.every((w) => text.includes(` ${w} `));
};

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
  [/apple services|apple\.com|itunes|icloud|google one|disney|vidio|prime video|\bviu\b|wetv|anthropic|claude\.ai|openai|chatgpt/i, "Entertainment", "Subscription"],
  [/cgv|xxi|cinepolis|bioskop/i, "Entertainment", "Bioskop"],
  [/pln|listrik/i, "Utilities", "Listrik"],
  [/indihome|biznet|first media|myrepublic|internet/i, "Utilities", "Internet"],
  [/pdam/i, "Utilities", "Air"],
  [/telkomsel|indosat|xl axiata|smartfren|\bby\.u\b|\baxis\b|\btri\b|pulsa|kuota|paket data/i, "Utilities", "Pulsa & Kuota"],
  [/apotek|kimia farma|guardian|century/i, "Health", "Apotek"],
  [/indomaret|alfamart|alfamidi/i, "Groceries", "Supermarket"],
  [/superindo|hypermart|transmart|lotte|ranch market|hero\b/i, "Groceries", "Supermarket"],
  [/tokopedia|shopee|lazada|blibli|tiktok shop/i, "Shopping", "Lainnya"],
  [/traveloka|tiket\.com|agoda|airasia|garuda|lion air|citilink/i, "Travel", "Tiket"],
  [/kitabisa|baznas|dompet dhuafa|rumah zakat|lazismu|nu care|benihbaik|\bzakat\b/i, "Donation", "Donasi"],
  [/\bvape\b|vapor|liquid|\brokok\b|tobacco/i, "Lifestyle", "Rokok / Vape"],
  [/toys|mainan|\blego\b|hobby|gundam/i, "Shopping", "Mainan & Hobi"],
  [/\bkost?\b|kos-kosan|sewa kamar|mamikos|rukita|\bcove\b/i, "Housing", "Kos / Sewa"],
  [/biaya admin|admin fee|bank fee/i, "Admin Fee", "Bank Fee"],
  // BCA e-statements truncate merchant names and use their own fee wording.
  [/\bidm\b|indoma(ret)?\b/i, "Groceries", "Supermarket"],
  [/\balfa(mart|midi)?\b|\bsat\b|sumber alfaria/i, "Groceries", "Supermarket"],
  [/\bfmi\b|familymart|lawson|circle k/i, "Food & Beverage", "Snack"],
  [/biaya adm|biaya txn|bi-fast transfer fee|bif biaya/i, "Admin Fee", "Bank Fee"],
  [/pajak bunga|koreksi bunga/i, "Admin Fee", "Bank Fee"],
];

// Credit card bill payments: BCA type "KARTU KREDIT", e-banking bill payments naming a card, Jago
// "Credit Card Payment", or notes like "bayar cc" / "tagihan kk".
const CARD_PAYMENT = /kartu kredit|credit card|card payment|\b(bayar|byr|tagihan|pembayaran)\s+(cc|kk)\b|\bcc\s+(payment|bill)\b/i;

// Income keywords (statement credits).
const INCOME_RULES: [RegExp, string, string][] = [
  [/cashback/i, "Other", "Cashback"],
  [/pinjam|pelunasan|bayar hutang|bayar utang|cicilan hutang/i, "Loan", "Pengembalian Pinjaman"],
  [/refund|pengembalian/i, "Other", "Refund"],
  [/\bbunga\b|interest/i, "Investment", "Interest"],
  [/gaji|payroll|salary/i, "Salary", "Main Job"],
];

/** "9:30" → 9. String comparison would put "9:30" after "16:00". */
const hourOf = (time?: string) => (time ? parseInt(time.split(":")[0], 10) : NaN);

const NOTE_RULES: [RegExp, (time?: string) => [string, string]][] = [
  [/pajak bunga|koreksi bunga/i, () => ["Admin Fee", "Bank Fee"]],
  [/sarapan|breakfast/i, () => ["Food & Beverage", "Sarapan"]],
  [/makan|lunch|dinner|padang|warteg|bakso|nasi|ayam|sate|resto/i, (t) => ["Food & Beverage", hourOf(t) < 16 ? "Makan Siang" : "Makan Malam"]],
  [/snack|jajan/i, () => ["Food & Beverage", "Snack"]],
  [/kopi|coffee|ngopi/i, () => ["Food & Beverage", "Kopi"]],
  [/belanja bulanan|groceries|pasar/i, () => ["Groceries", "Bulanan"]],
  [/obat|dokter/i, () => ["Health", "Dokter"]],
  [/gym/i, () => ["Health", "Gym"]],
  [/bayar hutang|bayar utang|cicil hutang|cicil utang/i, () => ["Account Transfer", "Bayar Hutang"]],
  [/pinjam(in|kan)?\b|minjemin|ngutangin/i, () => ["Account Transfer", "Pinjamkan Uang"]],
  [/\bkost?\b|bayar kos|sewa kamar/i, () => ["Housing", "Kos / Sewa"]],
  [/\bzakat\b/i, () => ["Donation", "Zakat"]],
  [/sedekah|infaq|infak|sodaqoh|sumbangan|donasi/i, () => ["Donation", "Sedekah / Infaq"]],
  [/rokok|vape|liquid|\bpod\b/i, () => ["Lifestyle", "Rokok / Vape"]],
  [/pulsa|kuota|paket data/i, () => ["Utilities", "Pulsa & Kuota"]],
  [/mainan|toys?\b/i, () => ["Shopping", "Mainan & Hobi"]],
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
  // BCA prefixes some lines with a counter ("10 WSID9527100", "11 WSID9527100"); drop leading
  // numbers so history still recognises the same merchant / ATM.
  const merchant = normalise(input.merchant).replace(/^(\d+ )+/, "");

  const allText = `${input.merchant} ${input.text} ${input.bankType ?? ""}`;

  // 0. Transfer to/from the user's own name: moving own money, not income or spending.
  if (isOwnName(`${input.merchant} ${input.text}`, input.ownName) && valid(config, input.type, "Account Transfer", "Antar Rekening"))
    return { category: "Account Transfer", subCategory: "Antar Rekening", reason: "own-account" };

  // 0b. Paying a credit card bill: the purchases were already recorded on the card, so the
  // payment only moves money (not spending again).
  if (
    input.type === "expense" &&
    CARD_PAYMENT.test(allText) &&
    valid(config, "expense", "Account Transfer", "Bayar Kartu Kredit")
  )
    return { category: "Account Transfer", subCategory: "Bayar Kartu Kredit", reason: "card-payment" };

  // 1. History: most recent transaction of the same type whose description contains this merchant.
  if (merchant.length >= 3) {
    const hit = historyIndex(history).find((t) => t.type === input.type && t.text.includes(merchant));
    if (hit && valid(config, input.type, hit.category, hit.subCategory))
      return { category: hit.category, subCategory: hit.subCategory, reason: "history" };
  }

  if (input.type === "income") {
    for (const [re, cat, sub] of INCOME_RULES)
      if (re.test(input.text) && valid(config, "income", cat, sub)) return { category: cat, subCategory: sub, reason: "notes" };
    if (/\bdeposito\b/i.test(allText) && !/\bbunga\b|interest|pajak/i.test(allText) && valid(config, "income", "Account Transfer", "Antar Rekening"))
      return { category: "Account Transfer", subCategory: "Antar Rekening", reason: "notes" };
    return null;
  }

  for (const [re, cat, sub] of MERCHANT_RULES)
    if (re.test(input.merchant) && valid(config, "expense", cat, sub)) return { category: cat, subCategory: sub, reason: "merchant" };

  for (const [re, pick] of NOTE_RULES)
    if (re.test(input.text)) {
      const [cat, sub] = pick(input.time);
      if (valid(config, "expense", cat, sub)) return { category: cat, subCategory: sub, reason: "notes" };
    }

  if (/\bdeposito\b/i.test(allText) && !/\bbunga\b|interest|koreksi bunga|pajak/i.test(allText) && valid(config, "expense", "Account Transfer", "Antar Rekening"))
    return { category: "Account Transfer", subCategory: "Antar Rekening", reason: "notes" };

  if (input.pocket)
    for (const [re, cat, sub] of POCKET_RULES)
      if (re.test(input.pocket) && valid(config, "expense", cat, sub)) return { category: cat, subCategory: sub, reason: "pocket" };

  return null;
};
