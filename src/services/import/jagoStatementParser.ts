import { format, parse } from "date-fns";
import { TextSegment } from "./pdfText";

/**
 * Parser for Bank Jago "Monthly Statements" PDFs.
 *
 * Layout (one section per pocket):
 *   <Pocket name>                     Previous Balance   0,00
 *   Pocket ID ...                     Total Incoming    +2.400.000,00
 *                                     Total Outgoing       -16.500,00
 *                                     Closing Balance    2.383.500,00
 *   Date & Time | Source/Destination | Transaction Details | Notes | Amount | Balance
 *   29 Sep 2026 | Main Pocket        | Pocket Money In     |       | +2.400.000,00 | 2.400.000,00
 *   19:11       | Movement between.. | #ID 260929-26ML-... |
 *
 * Rows span several text lines; we bucket segments into columns by the x position
 * of the header labels, and recognise amounts by their money format.
 */

export type JagoRowKind = "internal" | "expense" | "income";

export interface JagoRow {
  externalId?: string;
  date: string; // yyyy-MM-dd
  time?: string;
  pocket: string;
  type: string; // "POS Transaction", "QRIS Payment", ...
  counterparty: string; // first line of Source/Destination
  sourceDetail: string[]; // remaining Source/Destination lines
  notes: string;
  amount: number; // signed, rupiah
  balance: number | null;
  kind: JagoRowKind;
  knownType: boolean;
}

export interface JagoPocket {
  name: string;
  previous: number | null;
  closing: number | null;
  rows: JagoRow[];
}

export interface JagoCheck {
  ok: boolean;
  label: string;
  detail?: string;
}

export interface JagoStatement {
  month: string | null; // YYYY-MM
  pockets: JagoPocket[];
  rows: JagoRow[];
  openingBalance: number;
  closingBalance: number;
  checks: JagoCheck[];
  /** Structure-only summary for bug reports — no amounts, names or notes. */
  debug: Record<string, unknown>;
}

const MONEY = /^[+-]?\d{1,3}(\.\d{3})*,\d{2}$/;
const DATE = /^\d{1,2} [A-Z][a-z]{2} \d{4}$/;
const TIME = /^\d{1,2}:\d{2}$/;
const KNOWN_TYPES = ["Pocket Money In", "Pocket Money Out", "POS Transaction", "QRIS Payment", "Outgoing Transfer", "Incoming Transfer"];

export const parseMoney = (s: string): number => {
  const neg = s.trim().startsWith("-");
  const n = Number(s.replace(/[+\-\s]/g, "").replace(/\./g, "").replace(",", "."));
  return Math.round((neg ? -n : n) * 100) / 100;
};

const near = (a: number, b: number, tol = 3) => Math.abs(a - b) <= tol;

// Indonesian month abbreviations → English, so "5 Agu 2026" parses like "5 Aug 2026".
const ID_MONTHS: Record<string, string> = { Mei: "May", Agu: "Aug", Agt: "Aug", Okt: "Oct", Nop: "Nov", Des: "Dec", Peb: "Feb" };
const parseRowDate = (s: string): Date => {
  const [d, m, y] = s.split(" ");
  return parse(`${d} ${ID_MONTHS[m] ?? m} ${y}`, "d MMM yyyy", new Date());
};

/** Value printed on the same line, to the right of a label (e.g. "Closing Balance   2.383.500,00"). */
const valueRightOf = (segs: TextSegment[], label: TextSegment): number | null => {
  const v = segs.find((s) => s.page === label.page && near(s.y, label.y) && s.x > label.xEnd && MONEY.test(s.text));
  return v ? parseMoney(v.text) : null;
};

export const looksLikeJago = (segs: TextSegment[]) =>
  segs.some((s) => /Monthly Statements/i.test(s.text)) &&
  segs.some((s) => /Jago/i.test(s.text)) &&
  segs.some((s) => s.text === "Date & Time");

export const parseJagoStatement = (segs: TextSegment[]): JagoStatement => {
  // Reading order: page, then top → bottom, then left → right.
  const all = [...segs].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);

  // Period, e.g. "Monthly Statements - September 2026"
  let month: string | null = null;
  const period = all.find((s) => /Monthly Statements\s*-\s*[A-Za-z]+ \d{4}/.test(s.text));
  if (period) {
    const m = period.text.match(/-\s*([A-Za-z]+ \d{4})/);
    if (m) {
      const d = parse(m[1], "MMMM yyyy", new Date());
      if (!isNaN(d.getTime())) month = format(d, "yyyy-MM");
    }
  }

  // Pocket sections start at the line right above "Pocket ID ...".
  const pocketIdLines = all.filter((s) => /^Pocket ID\b/.test(s.text));
  const pockets: (JagoPocket & { page: number; y: number })[] = pocketIdLines.map((pid) => {
    const nameSeg = all
      .filter((s) => s.page === pid.page && s.y > pid.y && s.y - pid.y < 30 && Math.abs(s.x - pid.x) < 10)
      .sort((a, b) => a.y - b.y)[0];
    const inSection = (label: string) =>
      all.find((s) => s.page === pid.page && s.text === label && s.y <= nameSeg?.y + 5 && s.y > pid.y - 80);
    const prev = inSection("Previous Balance");
    const close = inSection("Closing Balance");
    return {
      name: nameSeg?.text ?? "Pocket",
      previous: prev ? valueRightOf(all, prev) : null,
      closing: close ? valueRightOf(all, close) : null,
      rows: [],
      page: pid.page,
      y: nameSeg?.y ?? pid.y,
    };
  });

  // Table headers give column positions.
  const headers = all.filter((s) => s.text === "Date & Time");
  const findOnLine = (h: TextSegment, label: string) =>
    all.find((s) => s.page === h.page && near(s.y, h.y) && s.text === label);

  const rows: JagoRow[] = [];
  let unknownTypes = 0;
  let badDates = 0;

  for (const h of headers) {
    const srcH = findOnLine(h, "Source/Destination");
    const detH = findOnLine(h, "Transaction Details");
    const notesH = findOnLine(h, "Notes");
    if (!srcH || !detH || !notesH) continue;

    // Owning pocket = nearest pocket section above this header (same page, or last one on earlier pages).
    const owner = [...pockets]
      .filter((p) => p.page < h.page || (p.page === h.page && p.y > h.y))
      .sort((a, b) => a.page - b.page || b.y - a.y)
      .pop();
    if (!owner) continue;

    // The table ends at the next header / pocket section on this page, or the page footer.
    const nextBoundary = Math.max(
      -Infinity,
      ...all
        .filter((s) => s.page === h.page && s.y < h.y - 2 && (s.text === "Date & Time" || /^Pocket ID\b/.test(s.text) || /^PT Bank Jago/.test(s.text) || s.text === "DISCLAIMER"))
        .map((s) => s.y + 30),
    );
    const body = all.filter((s) => s.page === h.page && s.y < h.y - 2 && s.y > nextBoundary);
    const starts = body.filter((s) => s.x < srcH.x - 2 && DATE.test(s.text)).sort((a, b) => b.y - a.y);

    starts.forEach((start, i) => {
      const lower = i + 1 < starts.length ? starts[i + 1].y + 2 : start.y - 45;
      const cell = body.filter((s) => s.y <= start.y + 2 && s.y > lower);
      const col = (from: number, to: number) =>
        cell.filter((s) => s.x >= from - 2 && s.x < to - 2 && !MONEY.test(s.text)).sort((a, b) => b.y - a.y).map((s) => s.text);

      const dateCol = col(-Infinity, srcH.x);
      const src = col(srcH.x, detH.x);
      const det = col(detH.x, notesH.x);
      const notes = cell
        .filter((s) => s.x >= notesH.x - 2 && !MONEY.test(s.text))
        .sort((a, b) => b.y - a.y)
        .map((s) => s.text)
        .join(" ");
      const money = cell.filter((s) => MONEY.test(s.text)).sort((a, b) => a.x - b.x);
      if (money.length === 0) return;

      const amount = parseMoney(money[0].text);
      const balance = money.length > 1 ? parseMoney(money[money.length - 1].text) : null;
      const type = det.find((t) => !t.startsWith("#ID")) ?? "Unknown";
      const idLine = det.find((t) => t.startsWith("#ID"));
      const knownType = KNOWN_TYPES.includes(type);
      if (!knownType) unknownTypes++;

      const internal = /^Pocket Money (In|Out)$/.test(type) || src.some((t) => /Movement between Pockets/i.test(t));
      const d = parseRowDate(dateCol[0]);
      if (isNaN(d.getTime())) {
        // Skip just this row; the per-pocket balance check will flag it as missing.
        badDates++;
        return;
      }

      const row: JagoRow = {
        externalId: idLine ? `jago:${idLine.replace(/^#ID\s*/, "").trim()}` : undefined,
        date: format(d, "yyyy-MM-dd"),
        time: dateCol.find((t) => TIME.test(t)),
        pocket: owner.name,
        type,
        counterparty: (src[0] ?? "").replace(/\*+$/, "").trim(),
        sourceDetail: src.slice(1).filter((t) => !/Movement between Pockets/i.test(t)),
        notes,
        amount,
        balance,
        kind: internal ? "internal" : amount < 0 ? "expense" : "income",
        knownType,
      };
      owner.rows.push(row);
      rows.push(row);
    });
  }

  // ── Self-checks ──────────────────────────────────────────────
  const checks: JagoCheck[] = [];
  const fmt = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;
  for (const p of pockets) {
    if (p.previous === null || p.closing === null) {
      checks.push({ ok: false, label: `${p.name}: summary not found` });
      continue;
    }
    const sum = p.rows.reduce((s, r) => s + r.amount, 0);
    const expected = Math.round((p.previous + sum) * 100) / 100;
    const ok = Math.abs(expected - p.closing) < 0.01;
    checks.push({
      ok,
      label: `${p.name}: ${p.rows.length} ${p.rows.length === 1 ? "transaction" : "transactions"}`,
      detail: ok ? `Closing ${fmt(p.closing)} matches` : `Expected closing ${fmt(expected)}, statement says ${fmt(p.closing)} — some rows were not read`,
    });
  }
  if (pockets.length === 0) checks.push({ ok: false, label: "No pockets found — is this a Jago monthly statement?" });
  if (badDates > 0) checks.push({ ok: false, label: `${badDates} rows skipped`, detail: "their date couldn't be read" });

  const openingBalance = pockets.reduce((s, p) => s + (p.previous ?? 0), 0);
  const closingBalance = pockets.reduce((s, p) => s + (p.closing ?? 0), 0);

  return {
    month,
    pockets: pockets.map(({ page: _p, y: _y, ...rest }) => rest),
    rows,
    openingBalance,
    closingBalance,
    checks,
    debug: {
      pages: Math.max(0, ...segs.map((s) => s.page)),
      segments: segs.length,
      headers: headers.length,
      pockets: pockets.length,
      rows: rows.length,
      rowsPerPocket: pockets.map((p) => p.rows.length),
      types: [...new Set(rows.map((r) => (r.knownType ? r.type : "other")))],
      unknownTypes,
      badDates,
      monthFound: !!month,
      checksFailed: checks.filter((c) => !c.ok).length,
    },
  };
};
