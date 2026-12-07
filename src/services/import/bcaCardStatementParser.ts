import { TextSegment } from "./pdfText";
import type { ParsedStatement, StatementCheck, StatementRow } from "./statementTypes";

/**
 * Parser for BCA credit card e-statements ("REKENING KARTU KREDIT").
 *
 * Layout:
 *   header block: TANGGAL REKENING · TANGGAL JATUH TEMPO · TAGIHAN BARU · PEMBAYARAN MINIMUM
 *   TANGGAL (TRANSAKSI | PEMBUKUAN) | KETERANGAN | JUMLAH (RP)
 *   SALDO SEBELUMNYA                                        3.333.333
 *     5409-12XX-XXXX-3283  <holder>                         (one block per card)
 *     10-NOV   10-NOV   CICILAN BCA KE 03 DARI 03, IBOX     3.333.334
 *     10-NOV   12-NOV   PT MRT JAKARTA (PERSE  JAKARTA  ID      5.000
 *     31-OKT   31-OKT   PEMBAYARAN - MYBCA                  3.333.333 CR
 *   TOTAL                                                   3.338.334
 *   summary table: TAGIHAN SEBELUMNYA | PEMBAYARAN/CR | PEMBELANJAAN | BIAYA ADM & BUNGA | TAGIHAN BARU
 *
 * Amounts use "." for thousands. A "CR" suffix marks a credit (payment or refund), no suffix is a
 * charge. Credits are returned with `cardCredit` set: a payment is recorded from the bank side
 * (Bayar Kartu Kredit), so importing it here would count it twice.
 */

const DATE = /^(\d{2})-([A-Z]{3})$/;
const MONEY = /^(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)(?:\s*(CR))?$/;
const CARD_NO = /\b\d{4}-\d{2}[0-9X]{2}-[0-9X]{4}-(\d{4})\b/;
const SHORT_MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MEI: 5, JUN: 6, JUL: 7, AGU: 8, AGT: 8, SEP: 9, OKT: 10, NOV: 11, DES: 12,
};
const LONG_MONTHS: Record<string, number> = {
  JANUARI: 1, FEBRUARI: 2, MARET: 3, APRIL: 4, MEI: 5, JUNI: 6,
  JULI: 7, AGUSTUS: 8, SEPTEMBER: 9, OKTOBER: 10, NOVEMBER: 11, DESEMBER: 12,
};
const LONG_DATE = new RegExp(`\\b(\\d{1,2}) (${Object.keys(LONG_MONTHS).join("|")}) (\\d{4})\\b`);
const LABEL = /^(SUBTOTAL|TOTAL|SALDO SEBELUMNYA|MASTERCARD|VISA|JCB|%)/;

const near = (a: number, b: number, tol = 3) => Math.abs(a - b) <= tol;
const parseMoney = (s: string) => Math.round(Number(s.replace(/\./g, "").replace(",", ".")) * 100) / 100;
const round2 = (n: number) => Math.round(n * 100) / 100;
const fmt = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

export const looksLikeBcaCard = (segs: TextSegment[]) =>
  segs.some((s) => /^TAGIHAN BARU/.test(s.text)) &&
  segs.some((s) => /REKENING KARTU KREDIT|^SALDO SEBELUMNYA/.test(s.text)) &&
  segs.some((s) => /^JUMLAH \(RP\)/.test(s.text) || /^KETERANGAN$/.test(s.text));

interface Line {
  page: number;
  y: number;
  segs: TextSegment[];
}

export const parseBcaCardStatement = (segs: TextSegment[]): ParsedStatement => {
  // ── Lines, in reading order ───────────────────────────────────
  const sorted = [...segs].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const lines: Line[] = [];
  for (const s of sorted) {
    const last = lines[lines.length - 1];
    if (last && last.page === s.page && near(last.y, s.y, 2)) last.segs.push(s);
    else lines.push({ page: s.page, y: s.y, segs: [s] });
  }
  lines.forEach((l) => l.segs.sort((a, b) => a.x - b.x));
  const textOf = (l: Line) => l.segs.map((s) => s.text).join(" ");

  // ── Header info ───────────────────────────────────────────────
  let ref: { year: number; month: number } | null = null;
  const stmtLine = lines.find((l) => /TANGGAL REKENING/.test(textOf(l)));
  const stmtDate = stmtLine ? textOf(stmtLine).match(LONG_DATE) : null;
  if (stmtDate) ref = { year: Number(stmtDate[3]), month: LONG_MONTHS[stmtDate[2]] };
  if (!ref) {
    // The statement date can be hard to read; the due date is the following month (or the same one).
    const dueLine = lines.find((l) => /TANGGAL JATUH TEMPO/.test(textOf(l)));
    const due = dueLine ? textOf(dueLine).match(LONG_DATE) : null;
    if (due) {
      const m = LONG_MONTHS[due[2]] - 1;
      ref = m >= 1 ? { year: Number(due[3]), month: m } : { year: Number(due[3]) - 1, month: 12 };
    }
  }
  const month = ref ? `${ref.year}-${String(ref.month).padStart(2, "0")}` : null;

  const headerNewBill = (() => {
    const l = lines.find((ln) => ln.segs.some((s) => /^TAGIHAN BARU$/.test(s.text)) && /RP/.test(textOf(ln)));
    const v = l ? textOf(l).match(/RP\s?(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)/) : null;
    return v ? parseMoney(v[1]) : null;
  })();

  // ── Summary table (below its label row) ──────────────────────
  const tableValues = (labelTest: (t: string) => boolean, anchor: RegExp) => {
    const labelLine = lines.find((l) => l.segs.some((s) => anchor.test(s.text)));
    if (!labelLine) return null;
    const idx = lines.indexOf(labelLine);
    const values = lines
      .slice(idx + 1, idx + 5)
      .filter((l) => l.page === labelLine.page && labelLine.y - l.y < 60)
      .find((l) => l.segs.filter((s) => MONEY.test(s.text)).length >= 3);
    if (!values) return null;
    const out = new Map<string, number>();
    for (const label of lines
      .slice(Math.max(0, idx - 2), idx + 3)
      .filter((l) => l.page === labelLine.page && near(l.y, labelLine.y, 20))
      .flatMap((l) => l.segs)
      .filter((s) => labelTest(s.text))) {
      const cx = (label.x + label.xEnd) / 2;
      const nearest = values.segs
        .filter((s) => MONEY.test(s.text))
        .sort((a, b) => Math.abs((a.x + a.xEnd) / 2 - cx) - Math.abs((b.x + b.xEnd) / 2 - cx))[0];
      if (nearest) out.set(label.text, parseMoney(nearest.text.match(MONEY)![1]));
    }
    return out;
  };
  const table = tableValues(
    (t) => /^(TAGIHAN SEBELUMNYA|PEMBAYARAN\/CR|PEMBELANJAAN|BIAYA ADM|TAGIHAN BARU)/.test(t),
    /^TAGIHAN SEBELUMNYA$/,
  );
  const tableGet = (prefix: string) => {
    if (!table) return null;
    for (const [k, v] of table) if (k.startsWith(prefix)) return v;
    return null;
  };

  // ── Rows ──────────────────────────────────────────────────────
  const idCount = new Map<string, number>();
  const rows: StatementRow[] = [];
  const cards: string[] = [];
  let card = "";
  let opening: number | null = null;
  let lastRow: { row: StatementRow; line: Line; descX: number } | null = null;
  let total: number | null = null;

  for (const line of lines) {
    const text = textOf(line);
    const cardNo = text.match(CARD_NO);
    if (cardNo) {
      card = cardNo[1];
      if (!cards.includes(card)) cards.push(card);
      lastRow = null;
      continue;
    }
    const money = [...line.segs].reverse().find((s) => MONEY.test(s.text));
    if (/^SALDO SEBELUMNYA/.test(text)) {
      if (money && opening === null) opening = parseMoney(money.text.match(MONEY)![1]);
      lastRow = null;
      continue;
    }
    if (/^TOTAL\b/.test(text) && money) {
      total = parseMoney(money.text.match(MONEY)![1]);
      lastRow = null;
      continue;
    }

    const dates = line.segs.filter((s) => DATE.test(s.text) && SHORT_MONTHS[s.text.slice(3)]);
    if (dates.length >= 2 && money && money.x > dates[1].xEnd) {
      const m = money.text.match(MONEY)!;
      const credit = m[2] === "CR" || line.segs.some((s) => s.text === "CR" && s.x >= money.xEnd - 1);
      const amount = parseMoney(m[1]);
      const [dd, mon] = dates[0].text.split("-");
      const mm = SHORT_MONTHS[mon];
      const year = ref ? (mm > ref.month ? ref.year - 1 : ref.year) : new Date().getFullYear();
      const date = `${year}-${String(mm).padStart(2, "0")}-${dd}`;

      const descSegs = line.segs.filter((s) => s.x > dates[1].xEnd && s.xEnd <= money.x + 1 && s !== money && s.text !== "CR");
      const description = descSegs.map((s) => s.text).join(" ").trim();
      const cardTag = card || cards[0] || "card";
      const key = `bcacard:${cardTag}:${date}:${credit ? "-" : ""}${amount}:${description.replace(/\s+/g, " ").slice(0, 60)}`;
      const n = (idCount.get(key) ?? 0) + 1;
      idCount.set(key, n);

      const isPayment = /PEMBAYARAN|PAYMENT/i.test(description);
      const row: StatementRow = {
        externalId: n > 1 ? `${key}#${n}` : key,
        date,
        pocket: card ? `Card ··${card}` : "Card",
        type: credit ? (isPayment ? "Pembayaran" : "Kredit") : /^CICILAN/i.test(description) ? "Cicilan" : "Pembelanjaan",
        counterparty: descSegs[0]?.text.trim() || description,
        sourceDetail: descSegs.slice(1).map((s) => s.text),
        notes: description,
        amount: credit ? amount : -amount,
        balance: null,
        kind: credit ? "income" : "expense",
        knownType: true,
        ...(credit ? { cardCredit: isPayment ? ("payment" as const) : ("refund" as const) } : {}),
      };
      rows.push(row);
      lastRow = { row, line, descX: descSegs[0]?.x ?? dates[1].xEnd };
      continue;
    }

    // A wrapped description sits under the row, in the same column, with no date or amount.
    if (
      lastRow &&
      dates.length === 0 &&
      !money &&
      lastRow.line.page === line.page &&
      lastRow.line.y - line.y < 16 &&
      !LABEL.test(text) &&
      near(line.segs[0].x, lastRow.descX, 6)
    ) {
      lastRow.row.notes = `${lastRow.row.notes} ${text}`.trim();
      lastRow.row.sourceDetail.push(text);
      lastRow.line = line;
      continue;
    }
    lastRow = null;
  }

  // ── Self-checks ───────────────────────────────────────────────
  const checks: StatementCheck[] = [];
  const charges = round2(-rows.filter((r) => r.amount < 0).reduce((t, r) => t + r.amount, 0));
  const credits = round2(rows.filter((r) => r.amount > 0).reduce((t, r) => t + r.amount, 0));
  const open = opening ?? tableGet("TAGIHAN SEBELUMNYA");
  const closing = tableGet("TAGIHAN BARU") ?? headerNewBill ?? total;
  const adm = tableGet("BIAYA ADM") ?? 0;

  if (open !== null && closing !== null) {
    const expected = round2(open + charges - credits);
    const withFees = round2(expected + adm);
    const ok = Math.abs(expected - closing) < 1 || Math.abs(withFees - closing) < 1;
    checks.push({
      ok,
      label: `${rows.length} ${rows.length === 1 ? "transaction" : "transactions"}`,
      detail: ok
        ? `New bill ${fmt(closing)} matches`
        : `Previous bill ${fmt(open)} + charges ${fmt(charges)} − payments ${fmt(credits)} = ${fmt(expected)}, but the statement says ${fmt(closing)}. Some rows were not read`,
    });
  } else {
    checks.push({ ok: false, label: "Couldn't find the previous or new bill amount to check against" });
  }
  const spent = tableGet("PEMBELANJAAN");
  const paid = tableGet("PEMBAYARAN/CR");
  if (spent !== null && Math.abs(spent - charges) >= 1 && Math.abs(spent - charges - adm) >= 1 && Math.abs(spent - (charges - adm)) >= 1) {
    checks.push({ ok: false, label: "Charges don't match the summary", detail: `Read ${fmt(charges)}; statement says ${fmt(spent)}` });
  }
  if (paid !== null && Math.abs(paid - credits) >= 1) {
    checks.push({ ok: false, label: "Payments don't match the summary", detail: `Read ${fmt(credits)}; statement says ${fmt(paid)}` });
  }
  if (rows.length === 0) checks.push({ ok: false, label: "No transactions found. Is this a BCA credit card e-statement?" });

  const cardRows = (c: string) => rows.filter((r) => r.pocket === `Card ··${c}`);
  const pockets = (cards.length ? cards : [""]).map((c) => ({
    name: c ? `Card ··${c}` : "Card",
    previous: cards.length <= 1 ? open : null,
    closing: cards.length <= 1 ? closing : null,
    rows: c ? cardRows(c) : rows,
  }));

  return {
    bank: "BCA Card",
    month,
    pockets,
    rows,
    openingBalance: open ?? 0,
    closingBalance: closing ?? round2((open ?? 0) + charges - credits),
    checks,
    debug: {
      bank: "BCA Card",
      pages: Math.max(0, ...segs.map((s) => s.page)),
      segments: segs.length,
      lines: lines.length,
      cards: cards.length,
      rows: rows.length,
      charges: rows.filter((r) => r.amount < 0).length,
      credits: rows.filter((r) => r.amount > 0).length,
      continuationLines: rows.reduce((t, r) => t + r.sourceDetail.length, 0),
      openingFound: open !== null,
      closingFound: closing !== null,
      tableFound: !!table,
      tableLabels: table ? [...table.keys()] : [],
      statementDateFound: !!stmtDate,
      monthFound: !!month,
      checksFailed: checks.filter((c) => !c.ok).length,
    },
  };
};
