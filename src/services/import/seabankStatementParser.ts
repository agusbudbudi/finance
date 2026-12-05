import type { TextSegment } from "./pdfText";
import type { ParsedStatement, StatementCheck, StatementRow } from "./statementTypes";

/**
 * Parser for SeaBank "Rekening Koran" e-statements (PDF from the SeaBank app).
 *
 * Layout:
 *   REKENING KORAN · <holder> · <account> · 01 DEC 2026
 *   RINGKASAN REKENING  01 NOV 2026 sampai 30 NOV 2026
 *   REKENING | SALDO AWAL (IDR) | TRANSAKSI KELUAR (IDR) | TRANSAKSI MASUK (IDR) | SALDO AKHIR (IDR)
 *   TABUNGAN | 14.171.791       | 324.503                | 28.637                | 13.875.925
 *   DEPOSITO | JANGKA WAKTU | JATUH TEMPO | …            ← time deposits, not transactions: ignored
 *
 *   TABUNGAN - RINCIAN TRANSAKSI
 *   TANGGAL | TRANSAKSI          | KELUAR (IDR) | MASUK (IDR) | SALDO AKHIR (IDR)
 *   04 NOV  | ShopeePay          |       99.000 |             |        14.075.898
 *           | Pembayaran          ← category (small, grey)
 *           | Apple Services      ← note (optional)
 *
 * The date and amounts sit vertically centred in each row, so text in the TRANSAKSI column is
 * assigned to the nearest date rather than to the date above it. Amounts are right-aligned, so
 * they are put in a column by their right edge. Every row prints its running balance.
 *
 * SeaBank credits interest and deducts its tax every day. Those ~60 tiny rows are checked one
 * by one against the running balance, then merged into one interest row and one tax row per month.
 */

const MONEY = /^\d{1,3}(?:\.\d{3})*(?:,\d{2})?$/;
const MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6, JUL: 7, AUG: 8, AGU: 8, AGS: 8, AGT: 8,
  SEP: 9, OCT: 10, OKT: 10, NOV: 11, NOP: 11, DEC: 12, DES: 12,
};
const MON = Object.keys(MONTHS).join("|");
const DATE = new RegExp(`^(\\d{1,2}) (${MON})$`, "i");
const PERIOD = new RegExp(`(\\d{1,2}) (${MON}) (\\d{4}) (?:sampai|s\\.?d\\.?|to|-) (\\d{1,2}) (${MON}) (\\d{4})`, "i");
const SECTION_TITLE = /^(.+?)\s*-\s*RINCIAN TRANSAKSI$/i;
const KNOWN_TYPES = ["Bunga", "Pajak", "Pembayaran", "Transfer Masuk", "Transfer Keluar", "Transfer", "Top Up", "Tarik Tunai", "Biaya", "Deposito", "Cashback", "Refund"];
// Daily interest and its tax — merged into one row each per month.
const DAILY_INTEREST = /^(Pajak )?Bunga Tabungan$/i;

const near = (a: number, b: number, tol = 3) => Math.abs(a - b) <= tol;
const round2 = (n: number) => Math.round(n * 100) / 100;
const parseMoney = (s: string) => round2(Number(s.replace(/\./g, "").replace(",", ".")));
const pad = (n: number) => String(n).padStart(2, "0");
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

export const looksLikeSeabank = (segs: TextSegment[]) =>
  segs.some((s) => /^REKENING KORAN$/i.test(s.text)) &&
  segs.some((s) => SECTION_TITLE.test(s.text)) &&
  segs.some((s) => /^TRANSAKSI$/i.test(s.text));

export const parseSeabankStatement = (segs: TextSegment[]): ParsedStatement => {
  const all = [...segs].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const onLine = (ref: TextSegment, tol = 3) => all.filter((s) => s.page === ref.page && near(s.y, ref.y, tol));
  const fmt = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

  // ── Period ────────────────────────────────────────────────────
  let month: string | null = null;
  let startMonth = 1;
  let startYear = new Date().getFullYear();
  let endYear = startYear;
  const periodSeg = all.find((s) => PERIOD.test(s.text));
  if (periodSeg) {
    const m = periodSeg.text.match(PERIOD)!;
    startMonth = MONTHS[m[2].toUpperCase()];
    startYear = Number(m[3]);
    endYear = Number(m[6]);
    month = `${startYear}-${pad(startMonth)}`;
  }
  const rowDate = (text: string) => {
    const [, d, mon] = text.match(DATE)!;
    const mm = MONTHS[mon.toUpperCase()];
    const year = mm < startMonth ? endYear : startYear;
    return `${year}-${pad(mm)}-${pad(Number(d))}`;
  };

  // ── Account summary ("RINGKASAN REKENING") ────────────────────
  type Summary = { opening: number; out: number; in: number; closing: number };
  const summaries = new Map<string, Summary>();
  const sumHeader = all.find((s) => /^REKENING$/i.test(s.text) && onLine(s).some((o) => /^SALDO AWAL/i.test(o.text)));
  if (sumHeader) {
    const totalLine = all.find((s) => s.page === sumHeader.page && s.y < sumHeader.y && /^TOTAL\b/i.test(s.text));
    const floor = totalLine ? totalLine.y + 2 : sumHeader.y - 120;
    const labels = all.filter((s) => s.page === sumHeader.page && s.y < sumHeader.y - 2 && s.y > floor && near(s.x, sumHeader.x, 8));
    for (const l of labels) {
      const nums = onLine(l).filter((s) => s.x > l.xEnd && MONEY.test(s.text)).sort((a, b) => a.x - b.x).map((s) => parseMoney(s.text));
      if (nums.length >= 4) summaries.set(l.text.toUpperCase(), { opening: nums[0], out: nums[1], in: nums[2], closing: nums[3] });
    }
  }
  const deposits = all.filter((s) => /\(TD\d+/i.test(s.text)).length;

  // ── Transaction tables ────────────────────────────────────────
  type Section = { key: string; name: string; rows: StatementRow[] };
  const sections: Section[] = [];
  const titles = all.filter((s) => SECTION_TITLE.test(s.text));
  const sectionFor = (h: TextSegment) => {
    const title = [...titles].reverse().find((t) => t.page < h.page || (t.page === h.page && t.y > h.y));
    const key = (title?.text.match(SECTION_TITLE)?.[1] ?? "TABUNGAN").toUpperCase();
    let sec = sections.find((s) => s.key === key);
    if (!sec) {
      sec = { key, name: key === "TABUNGAN" ? "SeaBank" : `SeaBank ${titleCase(key)}`, rows: [] };
      sections.push(sec);
    }
    return sec;
  };

  const headers = all.filter((s) => /^TANGGAL$/i.test(s.text) && onLine(s).some((o) => /^TRANSAKSI$/i.test(o.text)));
  const idCount = new Map<string, number>();
  const unknownTypeNames = new Set<string>();
  const rowsPerPage: number[] = [];
  let badDates = 0;

  for (const h of headers) {
    const line = onLine(h).sort((a, b) => a.x - b.x);
    const trxH = line.find((s) => /^TRANSAKSI$/i.test(s.text));
    const outH = line.find((s) => /^KELUAR\b/i.test(s.text));
    const inH = line.find((s) => /^MASUK\b/i.test(s.text));
    const balH = line.find((s) => /^SALDO\b/i.test(s.text));
    if (!trxH || !outH || !inH || !balH) continue;
    // Right edge of each amount column = right edge of its header (incl. a separate "(IDR)" segment).
    const rightEdge = (col: TextSegment, next?: TextSegment) =>
      Math.max(...line.filter((s) => s.x >= col.x && (!next || s.x < next.x)).map((s) => s.xEnd));
    const cols = [
      { kind: "out" as const, edge: rightEdge(outH, inH) },
      { kind: "in" as const, edge: rightEdge(inH, balH) },
      { kind: "bal" as const, edge: rightEdge(balH) },
    ];
    const colOf = (s: TextSegment) => cols.reduce((best, c) => (Math.abs(c.edge - s.xEnd) < Math.abs(best.edge - s.xEnd) ? c : best)).kind;

    // Body: below the header, above the page footer / next table / next section title.
    const stops = all.filter(
      (s) =>
        s.page === h.page &&
        s.y < h.y - 2 &&
        (/^halaman\s+\d+/i.test(s.text) || SECTION_TITLE.test(s.text) || /^TANGGAL$/i.test(s.text) || /^TOTAL\b/i.test(s.text)),
    );
    const bottom = stops.length ? Math.max(...stops.map((s) => s.y)) + 2 : -Infinity;
    const body = all.filter((s) => s.page === h.page && s.y < h.y - 2 && s.y > bottom);

    const dates = body.filter((s) => s.x < trxH.x - 2 && DATE.test(s.text)).sort((a, b) => b.y - a.y);
    if (dates.length === 0) continue;
    const nearestDate = (s: TextSegment) => dates.reduce((best, d) => (Math.abs(d.y - s.y) < Math.abs(best.y - s.y) ? d : best));
    const section = sectionFor(h);

    for (const d of dates) {
      const cell = body.filter((s) => s !== d && nearestDate(s) === d);
      const text = cell
        .filter((s) => s.x >= trxH.x - 4 && s.x < outH.x - 5 && !(MONEY.test(s.text) && s.xEnd > outH.x))
        .sort((a, b) => b.y - a.y || a.x - b.x)
        .map((s) => s.text);
      const money = cell.filter((s) => s.xEnd > outH.x && MONEY.test(s.text));
      const out = money.find((s) => colOf(s) === "out");
      const inc = money.find((s) => colOf(s) === "in");
      const bal = money.find((s) => colOf(s) === "bal");
      if (!out && !inc) continue;

      let date: string;
      try {
        date = rowDate(d.text);
      } catch {
        badDates++;
        continue;
      }
      const amount = out ? -parseMoney(out.text) : parseMoney(inc!.text);
      const [title = "", type = "", ...rest] = text;
      const note = rest.join(" ");
      const knownType = KNOWN_TYPES.some((t) => t.toLowerCase() === type.toLowerCase());
      if (!knownType) unknownTypeNames.add(type || "(empty)");

      const key = `seabank:${section.key}:${date}:${amount}:${[title, type, note].join("|").replace(/\s+/g, " ").slice(0, 80)}`;
      const n = (idCount.get(key) ?? 0) + 1;
      idCount.set(key, n);
      rowsPerPage[h.page - 1] = (rowsPerPage[h.page - 1] ?? 0) + 1;

      section.rows.push({
        externalId: n > 1 ? `${key}#${n}` : key,
        date,
        pocket: section.name,
        type: type || title,
        // The note names the merchant ("Apple Services"); for transfers it's often an account number.
        counterparty: note && !/\d{6,}/.test(note) ? note : title,
        sourceDetail: [title],
        notes: note ? `${title} · ${note}` : "",
        amount,
        balance: bal ? parseMoney(bal.text) : null,
        // Placing money into / taking it out of a SeaBank time deposit is moving your own money.
        kind: /deposito/i.test(`${title} ${type}`) ? "internal" : amount < 0 ? "expense" : "income",
        knownType,
      });
    }
  }

  // ── Self-checks, per section (on the raw daily rows) ─────────
  const checks: StatementCheck[] = [];
  const mismatches: { section: string; date: string; type: string; diff: number }[] = [];
  let badBalances = 0;
  const pockets = sections.map((sec) => {
    const sum = summaries.get(sec.key) ?? (sections.length === 1 && summaries.size === 1 ? [...summaries.values()][0] : undefined);
    const firstPrinted = sec.rows.find((r) => r.balance !== null);
    const opening = sum?.opening ?? (firstPrinted ? round2(firstPrinted.balance! - firstPrinted.amount) : 0);
    const total = round2(sec.rows.reduce((t, r) => t + r.amount, 0));
    const closing = sum?.closing ?? [...sec.rows].reverse().find((r) => r.balance !== null)?.balance ?? round2(opening + total);

    let running = opening;
    let bad = 0;
    for (const r of sec.rows) {
      running = round2(running + r.amount);
      if (r.balance !== null && Math.abs(r.balance - running) >= 0.01) {
        bad++;
        mismatches.push({ section: sec.name, date: r.date, type: r.type, diff: round2(running - r.balance) });
        running = r.balance; // resync so one missed row isn't reported many times
      }
    }
    badBalances += bad;
    const expected = round2(opening + total);
    const ok = Math.abs(expected - closing) < 0.01 && bad === 0;
    const where = mismatches
      .filter((m) => m.section === sec.name)
      .slice(0, 3)
      .map((m) => `${m.date.slice(8)}/${m.date.slice(5, 7)} ${m.type} (${m.diff > 0 ? "+" : "−"}${fmt(Math.abs(m.diff))})`)
      .join(", ");
    checks.push({
      ok,
      label: `${sec.name}: ${sec.rows.length} ${sec.rows.length === 1 ? "transaction" : "transactions"}`,
      detail: ok
        ? `Closing ${fmt(closing)} matches`
        : bad > 0
          ? `${bad} printed balance${bad === 1 ? "" : "s"} didn't match the running total: ${where}`
          : `Expected closing ${fmt(expected)}, statement says ${fmt(closing)} — some rows were not read`,
    });
    if (!sum) checks.push({ ok: false, label: `${sec.name}: account summary not found`, detail: "opening balance taken from the first row" });
    else {
      const readIn = round2(sec.rows.filter((r) => r.amount > 0).reduce((t, r) => t + r.amount, 0));
      const readOut = round2(-sec.rows.filter((r) => r.amount < 0).reduce((t, r) => t + r.amount, 0));
      if (Math.abs(readIn - sum.in) >= 0.01 || Math.abs(readOut - sum.out) >= 0.01) {
        checks.push({
          ok: false,
          label: `${sec.name}: totals don't match the summary`,
          detail: `Read in ${fmt(readIn)} / out ${fmt(readOut)}; statement says in ${fmt(sum.in)} / out ${fmt(sum.out)}`,
        });
      }
    }
    return { name: sec.name, previous: opening, closing, rows: mergeDailyInterest(sec) };
  });

  const rawRows = sections.flatMap((s) => s.rows);
  const rows = pockets.flatMap((p) => p.rows);
  if (rawRows.length === 0) checks.push({ ok: false, label: "No transactions found — is this a SeaBank e-statement?" });
  if (badDates > 0) checks.push({ ok: false, label: `${badDates} rows skipped`, detail: "their date couldn't be read" });

  return {
    bank: "SeaBank",
    month,
    pockets,
    rows,
    openingBalance: round2(pockets.reduce((t, p) => t + (p.previous ?? 0), 0)),
    closingBalance: round2(pockets.reduce((t, p) => t + (p.closing ?? 0), 0)),
    checks,
    debug: {
      bank: "SeaBank",
      pages: Math.max(0, ...segs.map((s) => s.page)),
      segments: segs.length,
      headers: headers.length,
      sectionTitles: titles.length,
      sections: sections.map((s) => s.key),
      summaryRows: [...summaries.keys()],
      deposits,
      rawRows: rawRows.length,
      rows: rows.length,
      rowsPerSection: sections.map((s) => s.rows.length),
      rowsPerPage,
      internalRows: rows.filter((r) => r.kind === "internal").length,
      types: [...new Set(rawRows.map((r) => (r.knownType ? r.type : "other")))],
      unknownTypeNames: [...unknownTypeNames],
      badBalances,
      badDates,
      mismatches,
      monthFound: !!month,
      checksFailed: checks.filter((c) => !c.ok).length,
    },
  };
};

/** Collapse the daily "Bunga Tabungan" / "Pajak Bunga Tabungan" rows into one row each per month. */
const mergeDailyInterest = (sec: { key: string; name: string; rows: StatementRow[] }): StatementRow[] => {
  const out: StatementRow[] = [];
  const groups = new Map<string, StatementRow[]>();
  for (const r of sec.rows) {
    const title = r.sourceDetail[0] ?? "";
    if (!DAILY_INTEREST.test(title)) {
      out.push(r);
      continue;
    }
    const k = `${title.toLowerCase()}|${r.date.slice(0, 7)}|${r.amount < 0 ? "out" : "in"}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  for (const [k, g] of groups) {
    if (g.length === 1) {
      out.push(g[0]);
      continue;
    }
    const first = g[0];
    const last = g[g.length - 1];
    const title = first.sourceDetail[0];
    const range = `${Number(first.date.slice(8))}–${Number(last.date.slice(8))}`;
    out.push({
      ...last,
      externalId: `seabank:${sec.key}:${k.replace(/\s+/g, "-")}`,
      counterparty: title,
      notes: `${title} · ${g.length} days (${range})`,
      sourceDetail: [title, `${g.length} daily rows merged`],
      amount: round2(g.reduce((t, r) => t + r.amount, 0)),
      balance: null,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
};
