# Backlog Fidom — Simple Mode untuk rekonsiliasi bulanan

_Terakhir diperbarui: 5 Desember 2026_

## Konteks

Aplikasi ini dipakai untuk **rekonsiliasi bulanan**, bukan dibuka setiap hari. Sesi tipikal: di awal bulan, import / catat transaksi bulan lalu, cocokkan dengan saldo bank dan tagihan kartu kredit, cek budget, lalu anggap bulan itu selesai.

Kondisi sekarang: Simple Mode sudah bagus untuk **mencatat dan meninjau** (import e-statement + preview, list per hari, filter, Summary, Budget otomatis), tapi belum mendukung **rekonsiliasi** — belum ada cara mencocokkan catatan dengan saldo bank sebenarnya, dan beberapa tampilan masih berorientasi harian.

## Ringkasan prioritas

| ID | Item | Prioritas | Ukuran | Status |
|----|------|-----------|--------|--------|
| B1 | Halaman rekonsiliasi per bank / wallet | P0 | L | Todo |
| B2 | Default bulan ke bulan lalu + bulan dibagi antar halaman | P1 | S | Selesai |
| B3 | Deteksi duplikat saat import | P0 | M | Sebagian (statement Jago sudah) |
| B4 | Import untuk Income | P2 | S | Todo |
| B5 | Antrean "Needs review" untuk data yang belum lengkap | P1 | M | Todo |
| B6 | Ganti info harian dengan perbandingan bulan lalu | P1 | S | Selesai (tren 6 bulan sudah ada di Summary) |
| B7 | Status tutup bulan (checklist + kunci) | P2 | M | Todo |
| B8 | Kartu kredit: hindari hitung ganda & periode tagihan | P1 | M | Selesai (rekonsiliasi kartu menunggu B1) |
| B9 | Filter tidak lagi bocor antar halaman | P2 | S | Selesai |
| B10 | Kelola kategori lewat UI | P3 | M | Todo |
| B11 | Import e-statement bank (PDF) | P0 | L | Jago + BCA selesai (BCA dites dengan PDF asli) |
| B12 | Tagihan weekly lama dihitung ×4–5 setelah redesign | P1 | S | Butuh keputusan |
| B14 | Statement kartu kredit belum dibayar tidak mengurangi limit | P2 | S | Selesai |
| B15 | Catat setoran investasi | P2 | M | Todo |
| B16 | Gabungkan `useExpenseStore` ke `useSimpleTransactionStore` (satu sumber data) | P2 | L | Rencana |

Urutan pengerjaan yang disarankan: **B2 + B6** (cepat, langsung terasa) → **B3** → **B1** → **B5** → **B8** → sisanya.

Ukuran: S = setengah hari, M = 1–2 hari, L = 3+ hari.

---

## B1 — Halaman rekonsiliasi per bank / wallet

**Prioritas:** P0 · **Ukuran:** L

**Masalah.** Tidak ada cara mengecek apakah catatan sudah sama dengan rekening koran / app bank. Selisih hanya ketahuan kalau dihitung manual.

**Usulan.** Halaman baru `/simple/reconcile`. Per akun (bank, e-wallet, kartu kredit) untuk bulan terpilih:

- Saldo awal (otomatis dari saldo akhir bulan lalu yang sudah dikonfirmasi; bisa diisi manual untuk bulan pertama)
- \+ total masuk (income ke akun itu + transfer masuk)
- − total keluar (expense dari akun itu + transfer keluar)
- = **saldo akhir menurut catatan**
- Input **saldo akhir sebenarnya** (dari rekening koran)
- **Selisih**, dengan tautan "Lihat transaksi" yang membuka list Expenses/Income terfilter ke akun itu
- Tombol **Mark as matched** bila selisih = 0 (atau diterima dengan catatan)

**Kriteria selesai.**
- Setiap akun di `simple-mode-config.json` (banks + creditCards) muncul sebagai baris.
- Saldo akhir sebenarnya dan status matched tersimpan per akun per bulan, ikut tersinkron ke cloud.
- Selisih ≠ 0 tampil merah dengan nominalnya; = 0 tampil hijau.
- Transfer antar akun (field `toBank`) dihitung keluar dari akun asal dan masuk ke akun tujuan.

**Catatan teknis.** Perlu store baru (mis. `useReconciliationStore`) dengan data `{ month, account, actualClosing, matched, note }`. Logika perhitungan sebaiknya dipisah ke `services/calculations/` agar bisa diuji.

---

## B2 — Default bulan ke bulan lalu + bulan dibagi antar halaman

**Prioritas:** P1 · **Ukuran:** S

**Masalah.** Setiap halaman Simple Mode dibuka di bulan berjalan, padahal rekonsiliasi dilakukan di awal bulan untuk bulan sebelumnya. Bulan juga di-set ulang setiap pindah halaman (Expenses → Summary → Budget).

**Usulan.**
- Jika dibuka tanggal 1–10, default ke **bulan lalu**; selain itu bulan berjalan.
- Bulan terpilih disimpan di satu store (mis. `useUIStore.selectedMonth`) dan dipakai semua halaman Simple Mode.
- Opsional: ingat bulan terakhir yang dilihat (localStorage).

**Kriteria selesai.** Pilih November di Expenses → buka Summary → tetap November. ✅ Selesai: `useUIStore.simpleMonth` (disimpan di sessionStorage). Default ke bulan lalu di tanggal 1–10 (`defaultSimpleMonth`).

**File terkait.** `SimpleModePage.tsx`, `SimpleIncomePage.tsx`, `SimpleSummaryPage.tsx`, `SimpleBudgetPage.tsx`, `stores/useUIStore.ts`.

---

## B3 — Deteksi duplikat saat import

**Prioritas:** P0 · **Ukuran:** M

**Masalah.** Import file yang sama dua kali (atau file yang sebagian isinya sudah dicatat manual) menggandakan transaksi tanpa peringatan. Ini langsung merusak hasil rekonsiliasi.

**Usulan.**
- Di preview import, tandai baris yang kemungkinan duplikat: tanggal + nominal + sumber sama dengan transaksi yang sudah ada (deskripsi mirip sebagai sinyal tambahan).
- Baris duplikat **tidak dicentang secara default**; pengguna bisa tetap menyertakannya.
- Ringkasan di atas tabel: "3 kemungkinan duplikat dilewati".

**Kriteria selesai.** Import file yang sama dua kali berturut-turut → import kedua tidak menambah transaksi kecuali pengguna memilihnya.

**File terkait.** `components/simple-mode/BulkUploadModal.tsx`.

---

## B4 — Import untuk Income

**Prioritas:** P2 · **Ukuran:** S

**Masalah.** Bulk import hanya untuk expense; income harus dicatat satu per satu.

**Usulan.** Tombol Import di halaman Income dengan template sendiri (Date, To bank, Amount, Category, Details, Description). Reuse `BulkUploadModal` dengan prop `type`.

**Kriteria selesai.** Template income bisa diunduh, di-import, dan dicek duplikatnya (B3).

---

## B5 — Antrean "Needs review"

**Prioritas:** P1 · **Ukuran:** M

**Masalah.** Baris import yang ditandai "Missing ..." tetap masuk tanpa jejak. Setelah import, tidak ada cara menemukan transaksi yang kategorinya kosong / sumbernya kosong.

**Usulan.**
- Transaksi dengan data wajib kosong (kategori, sub kategori, sumber, nominal 0) diberi status **Needs review**.
- Chip "Needs review (N)" di toolbar list; badge kuning di baris.
- Status hilang otomatis setelah transaksi dilengkapi lewat Edit.

**Kriteria selesai.** Import file dengan 2 baris tanpa kategori → chip "Needs review (2)" muncul; setelah keduanya di-edit → chip hilang.

---

## B6 — Ganti info harian dengan perbandingan bulan lalu

**Prioritas:** P1 · **Ukuran:** S

**Masalah.** Untuk pemakaian bulanan, "Today Rp 0 · No activity" dan "Daily limit Rp 500k" tidak relevan dan memakan tempat.

**Usulan.**
- Expenses & Income: ganti baris "Today" dengan **perbandingan vs bulan lalu**, mis. "+12% vs November (Rp +900.000)".
- "Where it went": tampilkan perubahan per kategori, mis. "Food & Beverage ▲ Rp 800rb".
- Summary: tambahkan tren 6 bulan terakhir (income vs spending).
- Daily limit 500k dihapus (atau dijadikan pengaturan opsional).

**Kriteria selesai.** Tidak ada lagi angka "Today" di Simple Mode; setiap angka utama punya pembanding bulan lalu.

**File terkait.** `ExpenseOverview.tsx`, `IncomeOverview.tsx`, `SimpleSummaryPage.tsx`.

---

## B7 — Status tutup bulan

**Prioritas:** P2 · **Ukuran:** M · **Bergantung pada:** B1, B5

**Masalah.** Tidak ada penanda bulan mana yang sudah selesai direkonsiliasi.

**Usulan.**
- Checklist per bulan: semua akun matched (B1) · tidak ada Needs review (B5) · budget sudah dicek.
- Tombol **Close December** saat checklist lengkap → bulan dikunci (tambah/edit/hapus transaksi di bulan itu meminta konfirmasi "Reopen month").
- Indikator di pemilih bulan (✓ untuk bulan yang sudah ditutup).

**Kriteria selesai.** Bulan yang ditutup tidak bisa diubah tanpa membukanya kembali; daftar bulan menunjukkan status.

---

## B8 — Kartu kredit: hitung ganda & periode tagihan

**Prioritas:** P1 · **Ukuran:** M · **Status:** selesai. Pembayaran tagihan dicatat sebagai Account Transfer "Bayar Kartu Kredit" (tidak dihitung spending). `billingCycle.statementDate` per kartu sudah ada; Credit Card page menampilkan periode tagihan, dan tab Credit card di Summary punya pilihan "Statement period". Rekonsiliasi kartu per periode ikut B1.

**Masalah.**
1. Belanja CC dicatat sebagai expense. Jika **pembayaran tagihan CC** dari bank juga dicatat sebagai expense (mis. Payment › Tagihan), pengeluaran terhitung dua kali.
2. Periode tagihan CC (mis. tanggal 20 – 19) tidak sama dengan bulan kalender, sehingga sulit dicocokkan dengan lembar tagihan.

**Pertanyaan terbuka.**
- Bagaimana pembayaran tagihan CC dicatat saat ini?
- Tanggal cetak tagihan tiap kartu?

**Arah usulan.**
- Pembayaran tagihan CC dicatat sebagai **transfer** (bank → kartu), tidak dihitung sebagai spending.
- Tambah `statementDay` per kartu di config; tab Credit card di Summary bisa menampilkan per periode tagihan.
- Rekonsiliasi kartu (B1): total tagihan periode vs total belanja tercatat.

---

## B9 — Filter tidak bocor antar halaman

**Prioritas:** P2 · **Ukuran:** S

**Masalah.** Filter (kategori, sumber, rentang tanggal) disimpan di satu store global. Filter yang dipasang di Expenses ikut aktif diam-diam di Summary dan Income, sehingga angka terlihat "salah".

**Usulan.** Filter per halaman (state lokal atau dikunci per `type`), atau tampilkan banner "Filter aktif: … · Clear" di setiap halaman yang terpengaruh.

✅ **Selesai.** Filter baris di-reset saat `TransactionList` dibuka/ditinggalkan; Summary tidak lagi menerapkan filter. Bulan tetap dibagi antar halaman (B2).

**File terkait.** `stores/useSimpleTransactionStore.ts`, `TransactionList.tsx`, `ExpenseOverview.tsx`, `IncomeOverview.tsx`, `SimpleSummaryPage.tsx`.

---

## B10 — Kelola kategori lewat UI

**Prioritas:** P3 · **Ukuran:** M

**Masalah.** Kategori, bank, dan kartu hanya bisa diubah lewat `public/simple-mode-config.json` (perlu deploy ulang). Ilustrasi kategori juga harus ditambah manual di `CategoryIllustration.tsx`.

**Usulan.** Bagian "Categories & accounts" di Settings: tambah / ganti nama / arsipkan kategori, sub kategori, bank, kartu, plus pilih ikon. Disimpan per pengguna dan ikut sinkron.

---

## B11 — Import e-statement bank (PDF)

**Prioritas:** P0 · **Ukuran:** L · **Status:** v1 untuk Jago selesai

**Yang sudah ada (v1).**
- PDF dibaca di browser dengan `pdfjs-dist` (tanpa upload, tanpa OCR); PDF berpassword didukung.
- Parser Jago (`services/import/jagoStatementParser.ts`): kolom dipetakan dari posisi header, baris multi-line digabung, pindah antar pocket dilewati, cek saldo per pocket (previous + transaksi = closing).
- Saran kategori (`services/import/categorySuggest.ts`): riwayat → merchant → notes → pocket.
- Duplikat: `#ID` transaksi disimpan sebagai `externalId`; import ulang otomatis dilewati. Kemungkinan duplikat dengan catatan manual (tanggal + nominal + bank sama) tidak dicentang.
- Saldo awal/akhir statement disimpan di `useStatementStore` untuk rekonsiliasi (B1).

**Berikutnya.**
- Tes dengan PDF Jago asli; perbaiki parser bila cek saldo gagal (gunakan "Copy debug info").
- ✅ BCA (`services/import/bcaStatementParser.ts`): banyak section (rekening utama + pocket), transfer utama↔pocket dicocokkan sebagai internal, cek saldo berjalan + total ringkasan. Pilihan Jago/BCA terpisah di modal import.
- ✅ Kartu kredit BCA (`services/import/bcaCardStatementParser.ts`): belanja jadi expense kartu (`fromCC`), pembayaran/refund (CR) tidak diimport karena pembayaran dicatat dari sisi bank. Baru dites dengan data sintetis dari layout statement, belum dengan PDF asli.
- Bank lain (Mandiri, …): satu parser per format, daftar di `looksLike*`.
- CSV/Excel mutasi dari internet banking.
- Opsional: ekstraksi AI untuk format yang belum didukung, dengan persetujuan eksplisit sebelum file dikirim.

---

## B12 — Tagihan weekly lama dihitung ×4–5

**Prioritas:** P1 · **Ukuran:** S · **Status:** butuh keputusan

**Masalah.** Di production, tagihan `weekly` sebenarnya diperlakukan seperti bulanan (nominal ditagih sekali per bulan). Setelah redesign, `billForMonth` menghitung weekly sebagai nominal × jumlah kemunculan hari di bulan itu (4–5). Template lama tidak punya `dueWeekday`, jadi dianggap setiap Senin. Tagihan weekly lama yang nominalnya sebenarnya total sebulan akan tampil/terposting 4–5× lipat.

**Opsi.**
- (a) Template weekly tanpa `dueWeekday` tetap dihitung bulanan (nominal × 1) sampai di-edit dan harinya dipilih; tampilkan hint "Pilih hari untuk menghitung per minggu".
- (b) Biarkan bila tidak ada tagihan weekly di data asli.

**Kriteria selesai.** Data production dengan tagihan weekly lama menghasilkan total bulanan yang sama seperti sebelum redesign.

**File terkait.** `utils/recurring.ts` (`billForMonth`), `components/simple-mode/SimpleBillDrawer.tsx`.

---

## B14 — Statement kartu kredit belum dibayar tidak mengurangi limit

**Prioritas:** P2 · **Ukuran:** S

**Masalah.** Setelah `closeCycle`, transaksi pindah ke statement unpaid dan available limit kembali penuh, padahal tagihan belum dibayar.

**Kriteria selesai.** Available limit = limit − (current cycle + statement unpaid). ✅ Selesai: `cardUsage()` di `utils/creditCard.ts`, dipakai Credit Card page, drawer, Home dan Summary.

**File terkait.** `stores/useCreditCardStore.ts`, `pages/CreditCardPage.tsx`.

---

## B15 — Catat setoran investasi

**Prioritas:** P2 · **Ukuran:** M

**Masalah.** Halaman Investments hanya menyimpan rencana (setoran bulanan + estimasi return) dan proyeksi; tidak ada pencatatan setoran yang benar-benar dilakukan, jadi progres aktual tidak terlihat.

**Usulan.** Log setoran (tanggal, nominal, akun sumber, mengurangi saldo akun) + perbandingan aktual vs rencana.

---

## B16 — Gabungkan store expense ke store transaksi simple

**Prioritas:** P2 · **Ukuran:** L · **Status:** rencana, belum dikerjakan

**Masalah.** Setelah full mode dihapus, data pengeluaran ditulis dua kali: `useSimpleTransactionStore` (yang dilihat user) lalu disalin ke `useExpenseStore` (`type Expense`). Salinan itu bukan sekadar cermin, ia yang menjalankan efek sampingnya: potong saldo akun (bank), tambah charge ke siklus kartu kredit, dan refund saat dihapus. Akibatnya ada dua record per transaksi dengan id sama, kategori dipaksa cast (`tx.category as ExpenseCategory`), dan `CreditCardPage` membaca `expenses` untuk tahu charge mana yang terhubung ke transaksi (`expenses.some(e => e.id === tx.id)`).

**Tujuan.** Satu record per transaksi. Efek saldo/kartu dikelola langsung oleh `useSimpleTransactionStore` (atau service kecil yang ia panggil), tanpa `useExpenseStore`, `types/expense.ts`, dan kunci storage `expenses`.

**Yang perlu dipetakan dulu**
- Semua pembaca `expenses`: `useSimpleTransactionStore` (baris tambah, edit, hapus, rename kartu), `CreditCardPage` (`expenses`, `updateExpense`, deteksi charge terhubung, pindah "card only" charge), `storeHydration`.
- Efek samping di `addExpense`, `editExpense`, `deleteExpense`: saldo bank (+/−), `useCreditCardStore.addTransaction` / `removeTransaction`, kasus charge sudah masuk statement ("billed") yang tidak bisa ditarik.
- Transfer, Switching Out, pembayaran tagihan kartu (`isCardBillPayment`, `applyBillPayment`): pastikan tidak ikut terhitung dua kali.
- Data lama: record di `expenses` yang tidak punya padanan di `simpleTransactions` (charge kartu lama "card only") dan sebaliknya.

**Langkah usulan**
1. Tulis test karakterisasi untuk perilaku sekarang: tambah/edit/hapus expense bank, expense kartu, charge billed, bayar tagihan, transfer. Tanpa ini refactor tidak aman.
2. Pindahkan efek samping ke satu modul (`services/transactionEffects.ts`) dengan fungsi `applyExpense`, `revertExpense`; `useExpenseStore` memanggilnya, hasil test harus tetap hijau.
3. Pindahkan pemanggil ke modul itu langsung dari `useSimpleTransactionStore`; ganti deteksi "charge terhubung" di `CreditCardPage` dengan lookup ke `simpleTransactions` per id.
4. Migrasi sekali jalan: untuk tiap `expenses` tanpa padanan di `simpleTransactions`, tentukan: dibuatkan transaksi simple (charge kartu lama) atau dibuang. Ekspor backup sebelum migrasi.
5. Hapus `useExpenseStore`, `types/expense.ts`, kunci `expenses` (masuk `OBSOLETE_KEYS` di `services/storage/legacyCleanup.ts`), dan pemetaan kategori legacy yang tersisa di `CategoryIllustration` / `utils/constants.ts`.

**Risiko.** Saldo akun dan limit kartu bergeser jika efek samping terhitung ganda atau terlewat. Tidak ada test sekarang. Kerjakan di branch terpisah dan bandingkan saldo akun + limit kartu sebelum dan sesudah pada salinan data nyata.

**Kriteria selesai.** Tidak ada import `useExpenseStore`; saldo akun, limit kartu, dan Summary identik dengan sebelum refactor pada data yang sama; hapus transaksi mengembalikan saldo/limit seperti biasa.

**File terkait.** `stores/useExpenseStore.ts`, `stores/useSimpleTransactionStore.ts`, `pages/CreditCardPage.tsx`, `stores/useCreditCardStore.ts`, `utils/accountBalance.ts`, `services/storage/storeHydration.ts`.

---

## Sudah selesai (revamp UI Simple Mode, Des 2026)

- Layout baru Expenses, Income, Summary, Budget, Settings; sidebar & header.
- Drawer kanan untuk tambah / lihat / edit transaksi dan budget (konten utama menyempit).
- Komponen custom: `Select`, `DatePicker`, `Popover`, `MonthSelector`, `Toast`.
- Ikon per kategori di list transaksi.
- Konfirmasi sebelum restore backup; ketik `RESET` sebelum hapus semua data.
- Notifikasi toast untuk simpan / hapus.

## Sudah selesai (full mode dihapus, Des 2026)

- Home, Accounts, Credit Card, Income, Budget, Spending, Bills, Investments versi full mode dihapus; Simple Mode jadi satu-satunya mode (URL lama `/home` dan `/dashboard` diarahkan ke Summary).
- Import Excel dihapus; import lewat e-statement bank. Ekspor Excel dan backup JSON tetap ada.
- Data sisa fitur full mode (`monthlyBudgets`, `freelanceIncome`, `recurring_tx`, dll.) dibersihkan sekali jalan setelah login + sync (`services/storage/legacyCleanup.ts`); restore backup lama melewati kunci itu.
- Quick log global di header (tambah expense / income dari halaman mana pun).

## Sudah selesai (brand redesign, Des 2026)

- Halaman Home, Accounts, Credit Card, Income, Budget, Spending, Bills, Investments ke brand baru; nama menu & URL disederhanakan (URL lama di-redirect).
- Satu komponen `Drawer` untuk semua form/detail; `ConfirmDialog` menggantikan `alert/confirm`.
- Ikon sidebar duotone, ilustrasi empty state global, ilustrasi di kartu ringkasan.
- Edit expense dengan koreksi saldo, close cycle kartu kredit, tagihan weekly/yearly dengan hari/bulan jatuh tempo.
- TypeScript type-check di build, ESLint untuk TS, xlsx dari CDN resmi SheetJS.
