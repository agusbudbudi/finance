import { TextSegment } from "./pdfText";
import type { ParsedStatement, StatementCheck, StatementRow } from "./statementTypes";

/**
 * Parser for BCA e-statements ("REKENING TAHAPAN" and the other BCA savings statements).
 *
 * Layout (per page):
 *   NO. REKENING : …   PERIODE : NOVEMBER 2026
 *   TANGGAL | KETERANGAN                         | CBG | MUTASI          | SALDO
 *   01/11   | SALDO AWAL                         |     |                 | 176,525,038.77
 *   01/11   | TRANSAKSI DEBIT    TGL: 31/10       |     | 185,000.00 DB   | 176,340,038.77
 *           | TANGGAL :31/10     QR 014           |
 *           |                    00000.00POP MART C
 *   01/11   | KR OTOMATIS        PROMO CASHBACK CR|     | 15,000.00       | 171,974,738.77
 *   …
 *   (last page) SALDO AWAL : … · MUTASI CR : … n · MUTASI DB : … n · SALDO AKHIR : …
 *
 * KETERANGAN holds two sub-columns: the transaction type (left) and detail lines (right).
 * MUTASI is "DB" for money out, no marker (or "CR") for money in. SALDO is printed only on some
 * rows (usually the last one of a day), which lets us verify the running balance.
 *
 * One PDF can hold several accounts: the main account followed by its pockets ("POKET").
 * Each account section starts with its own SALDO AWAL row and has its own summary block, so
 * rows are grouped per section and every section is balanced on its own. Transfers between
 * the main account and a pocket (same day, same amount, opposite sign) are marked internal.
 */

const MONEY = /^(\d{1,3}(?:,\d{3})*\.\d{2})(?:\s*(DB|CR))?$/;
const DATE = /^\d{2}\/\d{2}$/;
const ID_MONTHS: Record<string, number> = {
  JANUARI: 1, FEBRUARI: 2, MARET: 3, APRIL: 4, MEI: 5, JUNI: 6,
  JULI: 7, AGUSTUS: 8, SEPTEMBER: 9, OKTOBER: 10, NOVEMBER: 11, DESEMBER: 12,
};
const MONTH_YEAR = new RegExp(`\\b(${Object.keys(ID_MONTHS).join("|")}) (\\d{4})\\b`);
const KNOWN_TYPES = [
  "TRANSAKSI DEBIT", "BI-FAST DB", "BI-FAST CR", "TRSF E-BANKING DB", "TRSF E-BANKING CR",
  "KR OTOMATIS", "DB OTOMATIS", "BIAYA ADM", "BUNGA", "PAJAK BUNGA", "SETORAN TUNAI",
  "TARIKAN ATM", "SWITCHING DB", "SWITCHING CR", "KARTU KREDIT", "FLAZZ BCA",
  "BYR VIA E-BANKING", "BUNGA POKET", "PAJAK BUNGA POKET", "DR KOREKSI BUNGA", "CR KOREKSI BUNGA",
];
const SUMMARY = /^(SALDO AWAL|MUTASI CR|MUTASI DB|SALDO AKHIR)\b/;

const near = (a: number, b: number, tol = 3) => Math.abs(a - b) <= tol;
const parseMoney = (s: string) => Math.round(Number(s.replace(/,/g, "")) * 100) / 100;
const round2 = (n: number) => Math.round(n * 100) / 100;

export const looksLikeBca = (segs: TextSegment[]) => {
  const texts = new Set(segs.map((s) => s.text));
  return (
    segs.some((s) => /^REKENING\b/.test(s.text)) &&
    ["TANGGAL", "KETERANGAN", "MUTASI", "SALDO"].every((t) => texts.has(t)) &&
    segs.some((s) => /^PERIODE\b/.test(s.text))
  );
};

/** Pick the merchant / counterparty out of the detail lines (skips codes, dates and amounts). */
const pickCounterparty = (type: string, details: string[]) => {
  if (details.some((l) => /BIF BIAYA TXN/i.test(l))) return "BI-FAST transfer fee";
  const isCode = (l: string) =>
    !l ||
    l === "-" ||
    /^TGL\s*:/i.test(l) ||
    /^QR\s?C?\s?\d+$/i.test(l) ||
    /^[\d\s./-]+$/.test(l) || // account numbers, amounts like 20000.00
    /^\d{4}\/[A-Z]+\/[A-Z]{2}\d+/i.test(l) || // 0211/FTFVA/WS95271
    /^[\d,]+\.\d{2}$/.test(l) ||
    /^(BIF TRANSFER KE|MyBCA|KlikBCA)$/i.test(l);
  const name = details
    .filter((l) => !isCode(l.trim()))
    .map((l) =>
      l
        .replace(/^0{3,}\.\d{2}/, "") // 00000.00POP MART C → POP MART C
        .replace(/^\d+\//, "") // 19008/Ismaya Plus → Ismaya Plus
        .replace(/\s+CR$/, "") // PROMO CASHBACK CR → PROMO CASHBACK
        .trim(),
    )
    .find((l) => l && !isCode(l));
  if (name) return name;
  // No usable detail (e.g. BIAYA ADM): fall back to the type, nicely cased.
  return type.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
};

export const parseBcaStatement = (segs: TextSegment[]): ParsedStatement => {
  const all = [...segs].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const onLine = (ref: TextSegment) => all.filter((s) => s.page === ref.page && near(s.y, ref.y));
  const fmt = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

  // ── Header info ───────────────────────────────────────────────
  let month: string | null = null;
  let periodYear = new Date().getFullYear();
  let periodMonth = 1;
  const periodSeg = all.find((s) => MONTH_YEAR.test(s.text));
  if (periodSeg) {
    const [, m, y] = periodSeg.text.match(MONTH_YEAR)!;
    periodMonth = ID_MONTHS[m];
    periodYear = Number(y);
    month = `${y}-${String(periodMonth).padStart(2, "0")}`;
  }
  const accLabels = all.filter((s) => /^NO\.?\s*REKENING/.test(s.text));
  const accountOnPage = (page: number) => {
    const l = accLabels.find((s) => s.page === page);
    return l ? onLine(l).map((s) => s.text).join(" ").match(/(\d{4,})\s*$/)?.[1] ?? "" : "";
  };
  const firstLabel = accLabels[0];
  const holder = firstLabel
    ? onLine(firstLabel).find((s) => s.x < firstLabel.x - 20 && /[A-Za-z]{2,}/.test(s.text))?.text ?? ""
    : "";
  const mainAccount = accLabels.length ? accountOnPage(accLabels[0].page) : "";
  const accTag = mainAccount.slice(-4) || "acct";

  // ── Summary blocks (one per account section) ─────────────────
  const isDateLine = (s: TextSegment) => onLine(s).some((o) => DATE.test(o.text) && o.x < s.x);
  const summaryLabels = all.filter((s) => SUMMARY.test(s.text) && !isDateLine(s));
  type Block = { page: number; top: number; labels: TextSegment[] };
  const blocks: Block[] = [];
  for (const l of summaryLabels) {
    const last = blocks[blocks.length - 1];
    if (last && last.page === l.page && last.labels[last.labels.length - 1].y - l.y < 60) last.labels.push(l);
    else blocks.push({ page: l.page, top: l.y, labels: [l] });
  }
  const blockMoney = (b: Block | undefined, label: string) => {
    const l = b?.labels.find((s) => s.text.startsWith(label));
    if (!l) return null;
    const v = onLine(l).find((s) => s.x > l.x && MONEY.test(s.text))?.text ?? l.text.match(/(\d{1,3}(?:,\d{3})*\.\d{2})/)?.[1];
    return v ? parseMoney(v.match(MONEY)?.[1] ?? v) : null;
  };
  const blockCount = (b: Block | undefined, label: string) => {
    const l = b?.labels.find((s) => s.text.startsWith(label));
    const n = l ? onLine(l).filter((s) => s.x > l.x && /^\d{1,4}$/.test(s.text)).pop() : undefined;
    return n ? Number(n.text) : null;
  };

  // ── Rows, grouped into account sections ──────────────────────
  type Section = { name: string; opening: number | null; rows: StatementRow[]; page: number; y: number; block?: Block };
  const sections: Section[] = [];
  const sectionName = (page: number, headerY: number, index: number) => {
    const pocketLabel = all.find((s) => s.page === page && s.y > headerY && /\b(POKET|POCKET)\b/i.test(s.text));
    if (pocketLabel) return pocketLabel.text.replace(/^.*?\b(POKET|POCKET)\b\s*:?\s*/i, "Pocket ").trim() || "BCA Pocket";
    const acc = accountOnPage(page);
    if (index > 0 && acc && acc !== mainAccount) return `BCA ··${acc.slice(-4)}`;
    return index === 0 ? "BCA" : `BCA Pocket ${index}`;
  };

  const headers = all.filter((s) => s.text === "TANGGAL" && onLine(s).some((o) => o.text === "KETERANGAN"));
  const idCount = new Map<string, number>();
  let unknownTypes = 0;
  const unknownTypeNames = new Set<string>();
  const rowsPerPage: number[] = [];

  for (const h of headers) {
    const line = onLine(h);
    const cbgH = line.find((s) => s.text === "CBG");
    const mutH = line.find((s) => s.text === "MUTASI");
    const salH = line.find((s) => s.text === "SALDO");
    if (!mutH || !salH) continue;
    const dateEnd = h.xEnd + 15;
    const ketEnd = (cbgH ?? mutH).x - 5;
    const saldoSplit = (mutH.xEnd + salH.x) / 2; // money left of this = mutasi, right = saldo

    // Body: below the header, above the footer ("Bersambung…") or a summary block.
    const stops = all.filter(
      (s) => s.page === h.page && s.y < h.y && (/^Bersambung/i.test(s.text) || summaryLabels.includes(s)),
    );
    const bottom = stops.length ? Math.max(...stops.map((s) => s.y)) + 2 : -Infinity;
    const body = all.filter((s) => s.page === h.page && s.y < h.y - 2 && s.y > bottom);

    // Type vs detail sub-columns inside KETERANGAN.
    const ket = body.filter((s) => s.x >= dateEnd && s.x < ketEnd);
    const typeX = ket.length ? Math.min(...ket.map((s) => s.x)) : dateEnd;
    const detailXs = ket.map((s) => s.x).filter((x) => x > typeX + 30);
    const detailX = detailXs.length ? Math.min(...detailXs) : Infinity;

    const starts = body.filter((s) => s.x < dateEnd && DATE.test(s.text)).sort((a, b) => b.y - a.y);
    starts.forEach((start, i) => {
      const lower = i + 1 < starts.length ? starts[i + 1].y + 2 : bottom;
      const cell = body.filter((s) => s.y <= start.y + 2 && s.y > lower);
      const byY = (a: TextSegment, b: TextSegment) => b.y - a.y || a.x - b.x;
      const typeLines = cell.filter((s) => s.x >= dateEnd && s.x < Math.min(detailX - 3, ketEnd)).sort(byY).map((s) => s.text);
      const details = cell.filter((s) => s.x >= detailX - 3 && s.x < ketEnd).sort(byY).map((s) => s.text);
      const money = cell.filter((s) => s.x >= ketEnd && MONEY.test(s.text));
      const mut = money.find((s) => s.x < saldoSplit);
      const sal = money.find((s) => s.x >= saldoSplit);
      const type = typeLines[0] ?? "";
      const balance = sal ? parseMoney(sal.text.match(MONEY)![1]) : null;

      // SALDO AWAL opens a new account section (main account, then each pocket).
      if (/^SALDO AWAL/.test(type)) {
        sections.push({ name: sectionName(h.page, h.y, sections.length), opening: balance, rows: [], page: h.page, y: start.y });
        return;
      }
      if (!mut) return;
      if (sections.length === 0) sections.push({ name: "BCA", opening: null, rows: [], page: h.page, y: start.y });
      const section = sections[sections.length - 1];

      const m = mut.text.match(MONEY)!;
      const dbMarker =
        m[2] === "DB" ||
        cell.some((s) => s.text === "DB" && near(s.y, mut.y) && s.x > mut.x && s.x < saldoSplit);
      const amount = dbMarker ? -parseMoney(m[1]) : parseMoney(m[1]);

      const [dd, mm] = start.text.split("/").map(Number);
      const year = mm === 12 && periodMonth === 1 ? periodYear - 1 : periodYear;
      const date = `${year}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;

      const detailText = details.join(" ");
      const ownTransfer =
        !!holder &&
        /TRANSFER|TRSF/i.test(`${type} ${detailText}`) &&
        !/BIAYA/i.test(detailText) &&
        detailText.toUpperCase().includes(holder.toUpperCase());

      // Stable id: same statement → same ids, so re-importing skips rows already saved.
      const secIdx = sections.length - 1;
      const key = `bca:${accTag}:${secIdx}:${date}:${amount}:${`${type}|${detailText}`.replace(/\s+/g, " ").slice(0, 80)}`;
      const n = (idCount.get(key) ?? 0) + 1;
      idCount.set(key, n);

      const knownType = KNOWN_TYPES.includes(type);
      if (!knownType) {
        unknownTypes++;
        unknownTypeNames.add(type || "(empty)");
      }
      rowsPerPage[h.page - 1] = (rowsPerPage[h.page - 1] ?? 0) + 1;
      section.rows.push({
        externalId: n > 1 ? `${key}#${n}` : key,
        date,
        pocket: section.name,
        type,
        counterparty: pickCounterparty(type, details),
        sourceDetail: [...typeLines.slice(1), ...details],
        notes: detailText,
        amount,
        balance,
        kind: ownTransfer ? "internal" : amount < 0 ? "expense" : "income",
        knownType,
      });
    });
  }

  // Attach each summary block to its section: by matching SALDO AWAL first (blocks can be printed
  // after later sections), otherwise to the nearest section above it.
  for (const b of blocks) {
    const open = blockMoney(b, "SALDO AWAL");
    const byOpening = open !== null ? sections.find((sec) => !sec.block && sec.opening !== null && Math.abs(sec.opening - open) < 0.01) : undefined;
    const above = [...sections].reverse().find((sec) => !sec.block && (sec.page < b.page || (sec.page === b.page && sec.y > b.top)));
    const owner = byOpening ?? above;
    if (owner) owner.block = b;
  }

  // Money moved between the main account and a pocket shows up in both sections → internal.
  const TRANSFER_LIKE = /TRSF|TRANSFER|SWITCHING|PINDAH|POKET/i;
  if (sections.length > 1) {
    const matched = new Set<StatementRow>();
    sections.forEach((sec, si) => {
      for (const r of sec.rows) {
        if (matched.has(r) || !TRANSFER_LIKE.test(r.type)) continue;
        const twin = sections
          .filter((_, oi) => oi !== si)
          .flatMap((o) => o.rows)
          .find((o) => !matched.has(o) && o.date === r.date && Math.abs(o.amount + r.amount) < 0.01 && TRANSFER_LIKE.test(o.type));
        if (twin) {
          matched.add(r).add(twin);
          r.kind = "internal";
          twin.kind = "internal";
        }
      }
    });
  }

  // ── Self-checks, per section ──────────────────────────────────
  const checks: StatementCheck[] = [];
  const mismatches: { section: string; date: string; type: string; diff: number }[] = [];
  let badBalances = 0;
  const pockets = sections.map((sec, i) => {
    const opening = sec.opening ?? blockMoney(sec.block, "SALDO AWAL") ?? 0;
    const lastPrinted = [...sec.rows].reverse().find((r) => r.balance !== null)?.balance ?? null;
    const sum = round2(sec.rows.reduce((t, r) => t + r.amount, 0));
    const closing = blockMoney(sec.block, "SALDO AKHIR") ?? lastPrinted ?? round2(opening + sum);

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
    const expected = round2(opening + sum);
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

    const cr = blockMoney(sec.block, "MUTASI CR");
    const db = blockMoney(sec.block, "MUTASI DB");
    if (cr !== null && db !== null) {
      const readCr = round2(sec.rows.filter((r) => r.amount > 0).reduce((t, r) => t + r.amount, 0));
      const readDb = round2(-sec.rows.filter((r) => r.amount < 0).reduce((t, r) => t + r.amount, 0));
      if (Math.abs(readCr - cr) >= 0.01 || Math.abs(readDb - db) >= 0.01) {
        checks.push({
          ok: false,
          label: `${sec.name}: totals don't match the summary`,
          detail: `Read in ${fmt(readCr)} / out ${fmt(readDb)}; statement says in ${fmt(cr)} / out ${fmt(db)}`,
        });
      }
    }
    void i;
    return { name: sec.name, previous: opening, closing, rows: sec.rows };
  });

  const rows = sections.flatMap((s) => s.rows);
  if (rows.length === 0) checks.push({ ok: false, label: "No transactions found — is this a BCA e-statement?" });

  return {
    bank: "BCA",
    month,
    pockets,
    rows,
    openingBalance: round2(pockets.reduce((t, p) => t + (p.previous ?? 0), 0)),
    closingBalance: round2(pockets.reduce((t, p) => t + (p.closing ?? 0), 0)),
    checks,
    debug: {
      bank: "BCA",
      pages: Math.max(0, ...segs.map((s) => s.page)),
      segments: segs.length,
      headers: headers.length,
      sections: sections.length,
      rowsPerSection: sections.map((s) => s.rows.length),
      summaryBlocks: blocks.length,
      sectionsWithSummary: sections.filter((s) => s.block).length,
      rows: rows.length,
      internalRows: rows.filter((r) => r.kind === "internal").length,
      types: [...new Set(rows.map((r) => (r.knownType ? r.type : "other")))],
      unknownTypes,
      unknownTypeNames: [...unknownTypeNames],
      rowsPerPage,
      badBalances,
      mismatches: mismatches.map((m) => ({ section: m.section, date: m.date, type: m.type, diff: m.diff })),
      readCount: { in: rows.filter((r) => r.amount > 0).length, out: rows.filter((r) => r.amount < 0).length },
      summaryCount: sections.map((s) => ({ in: blockCount(s.block, "MUTASI CR"), out: blockCount(s.block, "MUTASI DB") })),
      holderFound: !!holder,
      monthFound: !!month,
      checksFailed: checks.filter((c) => !c.ok).length,
    },
  };
};
