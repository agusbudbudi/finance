import type { TextSegment } from "./pdfText";
import type { ParsedStatement, StatementCheck, StatementRow } from "./statementTypes";

/**
 * Parser for blu (BCA Digital) e-statements.
 *
 * Layout:
 *   blu · BCAdigital                                   bluAccount · Halaman 1 dari 2 / Page 1 of 2
 *   Nama / Name        Periode / Period    Total Pemasukan / Total Income     Saldo Awal / Initial Balance
 *   AGUS BUDIMAN       November 2026       Rp 500.104,57                      Rp 290.067,02
 *   Rekening / Account Mata Uang           Total Pengeluaran / Total Expense  Saldo Akhir / Ending Balance
 *   bluAccount         IDR (Rp)            Rp 636.758,94                      Rp 153.412,65
 *
 *   bluAccount - 0012…                                  ← one section per account
 *   Tanggal & Jam | Keterangan / Remarks                          | Nominal     | Sisa Saldo
 *   01 Nov 2026   | Transaksi Debit di Grab* a5e279f8615a56a6     | - 9.000,00  | 281.067,02
 *   05:11         | Garuda x bluDebit Card - •••• 9673 | 633…
 *
 * Rows are top-aligned (date on the same line as the remark). Later pages repeat neither the
 * section title nor the table header, so column positions come from the first header and rows
 * belong to the nearest section title above them. Every row prints its running balance.
 */

const MONEY = /^([+-])?\s?(\d{1,3}(?:\.\d{3})*,\d{2})$/;
const MONEY_IN = /(\d{1,3}(?:\.\d{3})*,\d{2})/;
const MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6, JUL: 7, AUG: 8, AGU: 8, AGS: 8, AGT: 8,
  SEP: 9, OCT: 10, OKT: 10, NOV: 11, NOP: 11, DEC: 12, DES: 12,
};
const FULL_MONTHS: Record<string, number> = {
  JANUARY: 1, JANUARI: 1, FEBRUARY: 2, FEBRUARI: 2, MARCH: 3, MARET: 3, APRIL: 4, MAY: 5, MEI: 5,
  JUNE: 6, JUNI: 6, JULY: 7, JULI: 7, AUGUST: 8, AGUSTUS: 8, SEPTEMBER: 9, OCTOBER: 10, OKTOBER: 10,
  NOVEMBER: 11, DECEMBER: 12, DESEMBER: 12,
};
const DATE = new RegExp(`^(\\d{1,2}) (${Object.keys(MONTHS).join("|")})[a-z]* (\\d{4})$`, "i");
const PERIOD = new RegExp(`^(${Object.keys(FULL_MONTHS).join("|")}) (\\d{4})$`, "i");
const TIME = /^\d{1,2}[:.]\d{2}$/;
const SECTION_TITLE = /^(blu[A-Za-z]*)\s*-/;
const FOOTER = /^BCA Digital (berizin|merupakan|is a)|blubybcadigital|haloblu/i;
// "Transaksi Debit di Grab* A-A4…" → type "Transaksi Debit", counterparty "Grab".
const PREFIXES: [RegExp, string][] = [
  [/^Transaksi Debit di\s+/i, "Transaksi Debit"],
  [/^Transaksi Kredit dari\s+/i, "Transaksi Kredit"],
  [/^Dana Masuk dari\s+/i, "Dana Masuk"],
  [/^Dana Keluar ke\s+/i, "Dana Keluar"],
  [/^Transfer (ke|dari)\s+/i, "Transfer"],
  [/^Pembayaran\s+/i, "Pembayaran"],
  [/^Pembelian\s+/i, "Pembelian"],
  [/^Top ?Up\s+/i, "Top Up"],
];
const KNOWN_TYPES = [...new Set(PREFIXES.map(([, t]) => t)), "Bunga", "Pajak Bunga", "Biaya"];

const near = (a: number, b: number, tol = 3) => Math.abs(a - b) <= tol;
const round2 = (n: number) => Math.round(n * 100) / 100;
const parseMoney = (s: string) => round2(Number(s.replace(/\./g, "").replace(",", ".")));
const pad = (n: number) => String(n).padStart(2, "0");

export const looksLikeBlu = (segs: TextSegment[]) =>
  segs.some((s) => /^Tanggal & Jam/i.test(s.text)) &&
  segs.some((s) => /^Sisa Saldo/i.test(s.text)) &&
  segs.some((s) => /blu/i.test(s.text));

/** Split a remark into the transaction type and the merchant / counterparty. */
const splitRemark = (remark: string) => {
  for (const [re, type] of PREFIXES) {
    if (re.test(remark)) {
      let who = remark.replace(re, "").trim();
      // "Grab* A-A47RGXOGWJR2AV" → "Grab"; keep "ANTHROPIC* CLAUDE SUB" (words, not a code).
      const star = who.match(/^(.+?)\*\s*(.*)$/);
      if (star) {
        const tail = star[2].trim();
        const isCode = !tail || (!/\s/.test(tail) && /\d/.test(tail));
        who = isCode ? star[1].trim() : `${star[1].trim()} ${tail}`;
      }
      return { type, counterparty: who };
    }
  }
  return { type: remark, counterparty: remark };
};

export const parseBluStatement = (segs: TextSegment[]): ParsedStatement => {
  const all = [...segs].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const fmt = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;
  const isMoney = (s: TextSegment) => MONEY.test(s.text);

  // ── Header block (value printed under its label) ──────────────
  const valueUnder = (label: RegExp) => {
    const l = all.find((s) => label.test(s.text));
    if (!l) return null;
    return all
      .filter((s) => s.page === l.page && s.y < l.y && l.y - s.y < 30 && near(s.x, l.x, 6))
      .sort((a, b) => b.y - a.y)[0] ?? null;
  };
  const moneyUnder = (label: RegExp) => {
    const v = valueUnder(label)?.text.match(MONEY_IN)?.[1];
    return v ? parseMoney(v) : null;
  };
  const opening = moneyUnder(/^Saldo Awal/i);
  const closing = moneyUnder(/^Saldo Akhir/i);
  const totalIn = moneyUnder(/^Total Pemasukan/i);
  const totalOut = moneyUnder(/^Total Pengeluaran/i);
  const holder = valueUnder(/^Nama\b/i)?.text ?? "";

  let month: string | null = null;
  const periodValue = valueUnder(/^Periode\b/i);
  const periodSeg = periodValue && PERIOD.test(periodValue.text) ? periodValue : all.find((s) => PERIOD.test(s.text));
  if (periodSeg) {
    const [, m, y] = periodSeg.text.match(PERIOD)!;
    month = `${y}-${pad(FULL_MONTHS[m.toUpperCase()])}`;
  }

  // ── Columns, from the first table header ─────────────────────
  const header = all.find((s) => /^Tanggal & Jam/i.test(s.text));
  const headerLine = header ? all.filter((s) => s.page === header.page && near(s.y, header.y)) : [];
  const ketH = headerLine.find((s) => /^Keterangan/i.test(s.text));
  const nomH = headerLine.find((s) => /^Nominal/i.test(s.text));
  const salH = headerLine.find((s) => /^Sisa Saldo/i.test(s.text));

  const checks: StatementCheck[] = [];
  const titles = all.filter((s) => SECTION_TITLE.test(s.text));
  type Section = { name: string; rows: StatementRow[] };
  const sections: Section[] = [];
  const sectionFor = (seg: TextSegment) => {
    const t = [...titles].reverse().find((s) => s.page < seg.page || (s.page === seg.page && s.y > seg.y));
    const name = t?.text.match(SECTION_TITLE)?.[1] ?? "bluAccount";
    let sec = sections.find((s) => s.name === name);
    if (!sec) sections.push((sec = { name, rows: [] }));
    return sec;
  };

  const idCount = new Map<string, number>();
  const unknownTypeNames = new Set<string>();
  const rowsPerPage: number[] = [];
  let skipped = 0;

  if (header && ketH && nomH && salH) {
    // Amounts are right-aligned: put each in the column whose header right edge is nearest.
    const nomEdge = nomH.xEnd;
    const salEdge = salH.xEnd;
    const isBalance = (s: TextSegment) => Math.abs(s.xEnd - salEdge) < Math.abs(s.xEnd - nomEdge);

    const starts = all.filter((s) => s.x < ketH.x - 2 && DATE.test(s.text) && (s.page > header.page || s.y < header.y));
    starts.forEach((start, i) => {
      const next = starts[i + 1];
      const stops = all.filter(
        (s) => s.page === start.page && s.y < start.y - 2 && (FOOTER.test(s.text) || SECTION_TITLE.test(s.text) || /^Tanggal & Jam/i.test(s.text)),
      );
      const lower = Math.max(
        next && next.page === start.page ? next.y + 2 : -Infinity,
        stops.length ? Math.max(...stops.map((s) => s.y)) + 2 : start.y - 60,
      );
      const cell = all.filter((s) => s.page === start.page && s.y <= start.y + 4 && s.y > lower && s !== start);

      const money = cell.filter((s) => s.x > ketH.x + 40 && isMoney(s));
      const amtSeg = money.find((s) => !isBalance(s));
      const balSeg = money.find(isBalance);
      if (!amtSeg) {
        skipped++;
        return;
      }
      const [, sign, digits] = amtSeg.text.match(MONEY)!;
      // The minus can be its own text run just left of the number.
      const minus =
        sign === "-" || cell.some((s) => /^[-−–]$/.test(s.text) && near(s.y, amtSeg.y) && s.xEnd <= amtSeg.x + 1 && amtSeg.x - s.xEnd < 12);
      const amount = minus ? -parseMoney(digits) : parseMoney(digits);

      // Remark lines: group the Keterangan column into visual lines, top to bottom.
      const textSegs = cell.filter((s) => s.x >= ketH.x - 4 && !isMoney(s) && !/^[-−–]$/.test(s.text) && s.xEnd < salEdge);
      const lines: TextSegment[][] = [];
      for (const s of textSegs.sort((a, b) => b.y - a.y || a.x - b.x)) {
        const l = lines.find((ln) => near(ln[0].y, s.y, 2));
        if (l) l.push(s);
        else lines.push([s]);
      }
      const lineTexts = lines.map((l) => l.sort((a, b) => a.x - b.x).map((s) => s.text).join(" ").trim());
      const remark = lineTexts[0] ?? "";
      const detail = lineTexts.slice(1).join(" ");
      const [detailMain, ref] = detail.split("|").map((t) => t.trim());
      const { type, counterparty } = splitRemark(remark);
      const knownType = KNOWN_TYPES.includes(type);
      if (!knownType) unknownTypeNames.add(type || "(empty)");

      const [, dd, mon, yyyy] = start.text.match(DATE)!;
      const date = `${yyyy}-${pad(MONTHS[mon.slice(0, 3).toUpperCase()])}-${pad(Number(dd))}`;
      const time = cell.find((s) => s.x < ketH.x - 2 && TIME.test(s.text))?.text.replace(".", ":");
      const section = sectionFor(start);

      // Card payments print the masked card; transfers print the source bank and the note ("BCA - Claude").
      const isCardLine = /bluDebit|Card\b|•{2,}|\*{4}/i.test(detailMain ?? "");
      const note = !detailMain || isCardLine ? "" : detailMain;
      const refId = ref?.replace(/\s+/g, "");

      const key = refId && /\d{6,}/.test(refId)
        ? `blu:${refId}`
        : `blu:${section.name}:${date}:${time ?? ""}:${amount}:${remark.replace(/\s+/g, " ").slice(0, 80)}`;
      const n = (idCount.get(key) ?? 0) + 1;
      idCount.set(key, n);
      rowsPerPage[start.page - 1] = (rowsPerPage[start.page - 1] ?? 0) + 1;

      section.rows.push({
        externalId: n > 1 ? `${key}#${n}` : key,
        date,
        time,
        pocket: section.name,
        type,
        counterparty,
        sourceDetail: [remark, ...(detailMain ? [detailMain] : [])],
        notes: note ? `${counterparty} · ${note}` : "",
        amount,
        balance: balSeg ? parseMoney(balSeg.text.match(MONEY)![2]) : null,
        kind: amount < 0 ? "expense" : "income",
        knownType,
      });
    });
  } else {
    checks.push({ ok: false, label: "Transaction table header not found — is this a blu e-statement?" });
  }

  // Money moved between bluAccount and a bluSaving / bluDeposito section shows up in both → internal.
  if (sections.length > 1) {
    const matched = new Set<StatementRow>();
    sections.forEach((sec, si) => {
      for (const r of sec.rows) {
        if (matched.has(r)) continue;
        const twin = sections
          .filter((_, oi) => oi !== si)
          .flatMap((o) => o.rows)
          .find((o) => !matched.has(o) && o.date === r.date && Math.abs(o.amount + r.amount) < 0.01);
        if (twin) {
          matched.add(r).add(twin);
          r.kind = "internal";
          twin.kind = "internal";
        }
      }
    });
  }
  for (const r of sections.flatMap((s) => s.rows)) {
    if (/\bblu(Saving|Deposito|Goal)/i.test(r.sourceDetail.join(" "))) r.kind = "internal";
  }

  // ── Self-checks ───────────────────────────────────────────────
  const mismatches: { section: string; date: string; type: string; diff: number }[] = [];
  let badBalances = 0;
  const single = sections.length === 1;
  const pockets = sections.map((sec) => {
    const first = sec.rows.find((r) => r.balance !== null);
    const open = single && opening !== null ? opening : first ? round2(first.balance! - first.amount) : 0;
    const total = round2(sec.rows.reduce((t, r) => t + r.amount, 0));
    const lastPrinted = [...sec.rows].reverse().find((r) => r.balance !== null)?.balance ?? null;
    const close = single && closing !== null ? closing : lastPrinted ?? round2(open + total);

    let running = open;
    let bad = 0;
    for (const r of sec.rows) {
      running = round2(running + r.amount);
      if (r.balance !== null && Math.abs(r.balance - running) >= 0.01) {
        bad++;
        mismatches.push({ section: sec.name, date: r.date, type: r.type, diff: round2(running - r.balance) });
        running = r.balance;
      }
    }
    badBalances += bad;
    const expected = round2(open + total);
    const ok = Math.abs(expected - close) < 0.01 && bad === 0;
    const where = mismatches
      .filter((m) => m.section === sec.name)
      .slice(0, 3)
      .map((m) => `${m.date.slice(8)}/${m.date.slice(5, 7)} ${m.type} (${m.diff > 0 ? "+" : "−"}${fmt(Math.abs(m.diff))})`)
      .join(", ");
    checks.push({
      ok,
      label: `${sec.name}: ${sec.rows.length} ${sec.rows.length === 1 ? "transaction" : "transactions"}`,
      detail: ok
        ? `Closing ${fmt(close)} matches`
        : bad > 0
          ? `${bad} printed balance${bad === 1 ? "" : "s"} didn't match the running total: ${where}`
          : `Expected closing ${fmt(expected)}, statement says ${fmt(close)} — some rows were not read`,
    });
    return { name: sec.name, previous: open, closing: close, rows: sec.rows };
  });

  const rows = sections.flatMap((s) => s.rows);
  if (single && totalIn !== null && totalOut !== null) {
    const readIn = round2(rows.filter((r) => r.amount > 0).reduce((t, r) => t + r.amount, 0));
    const readOut = round2(-rows.filter((r) => r.amount < 0).reduce((t, r) => t + r.amount, 0));
    if (Math.abs(readIn - totalIn) >= 0.01 || Math.abs(readOut - totalOut) >= 0.01) {
      checks.push({
        ok: false,
        label: "Totals don't match the statement summary",
        detail: `Read in ${fmt(readIn)} / out ${fmt(readOut)}; statement says in ${fmt(totalIn)} / out ${fmt(totalOut)}`,
      });
    }
  }
  if (opening === null || closing === null) checks.push({ ok: false, label: "Opening / ending balance not found in the header" });
  if (header && rows.length === 0) checks.push({ ok: false, label: "No transactions found — is this a blu e-statement?" });

  return {
    bank: "Blu",
    month,
    pockets,
    rows,
    openingBalance: single && opening !== null ? opening : round2(pockets.reduce((t, p) => t + (p.previous ?? 0), 0)),
    closingBalance: single && closing !== null ? closing : round2(pockets.reduce((t, p) => t + (p.closing ?? 0), 0)),
    checks,
    debug: {
      bank: "Blu",
      pages: Math.max(0, ...segs.map((s) => s.page)),
      segments: segs.length,
      headerFound: !!header,
      columnsFound: { keterangan: !!ketH, nominal: !!nomH, saldo: !!salH },
      sectionTitles: titles.length,
      sections: sections.map((s) => s.name),
      rows: rows.length,
      rowsPerSection: sections.map((s) => s.rows.length),
      rowsPerPage,
      skipped,
      internalRows: rows.filter((r) => r.kind === "internal").length,
      types: [...new Set(rows.map((r) => (r.knownType ? r.type : "other")))],
      unknownTypeNames: [...unknownTypeNames],
      withRef: rows.filter((r) => /^blu:\d/.test(r.externalId ?? "")).length,
      badBalances,
      mismatches,
      summaryFound: { opening: opening !== null, closing: closing !== null, in: totalIn !== null, out: totalOut !== null },
      holderFound: !!holder,
      monthFound: !!month,
      checksFailed: checks.filter((c) => !c.ok).length,
    },
  };
};
