/**
 * Pemformat tampilan (locale id-ID, zona Asia/Jakarta).
 * Ditulis manual tanpa Intl agar hasil sama di server dan klien (tanpa mismatch hidrasi).
 */

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;
const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

type DateInput = Date | string | number;

function wib(input: DateInput) {
  const d = new Date(new Date(input).getTime() + WIB_OFFSET_MS);
  return {
    weekday: d.getUTCDay(),
    day: d.getUTCDate(),
    month: d.getUTCMonth(),
    year: d.getUTCFullYear(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 1234567 menjadi "1.234.567". Desimal memakai koma. */
export function formatNumber(value: number, fractionDigits = 0): string {
  const negative = value < 0;
  const [intPart, decPart] = Math.abs(value).toFixed(fractionDigits).split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${grouped}${decPart ? `,${decPart}` : ""}`;
}

/** 10000 menjadi "10.000 L". */
export function formatLiter(value: number): string {
  return `${formatNumber(value)} L`;
}

/** 1250000 menjadi "Rp 1.250.000". */
export function formatRupiah(value: number): string {
  return `Rp ${formatNumber(value)}`;
}

/** 28909200000 menjadi "Rp 28,9 M". Dipakai di kartu sempit, nilai penuh di `title`. */
export function formatRupiahRingkas(value: number): string {
  const a = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (a >= 1e12) return `${sign}Rp ${formatNumber(a / 1e12, 1)} T`;
  if (a >= 1e9) return `${sign}Rp ${formatNumber(a / 1e9, 1)} M`;
  if (a >= 1e6) return `${sign}Rp ${formatNumber(a / 1e6, 1)} jt`;
  return formatRupiah(value);
}

/** "Selasa, 1 Desember 2026". */
export function formatDateLong(input: DateInput): string {
  const p = wib(input);
  return `${HARI[p.weekday]}, ${p.day} ${BULAN[p.month]} ${p.year}`;
}

/** "01/12/2026". */
export function formatDateShort(input: DateInput): string {
  const p = wib(input);
  return `${pad2(p.day)}/${pad2(p.month + 1)}/${p.year}`;
}

/** "14.05 WIB". */
export function formatTime(input: DateInput): string {
  const p = wib(input);
  return `${pad2(p.hour)}.${pad2(p.minute)} WIB`;
}
