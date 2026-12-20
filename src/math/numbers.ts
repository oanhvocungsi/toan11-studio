/** Đọc số kiểu Việt Nam: "1,5", "-3/4", "2". Trả về NaN nếu không hợp lệ. */
export function readNumber(text: string): number {
  const m = /^([+-]?\d+(?:[.,]\d+)?)(?:\/(\d+(?:[.,]\d+)?))?$/.exec(text.trim().replace(/\s+/g, ''));
  if (!m) return NaN;
  const value = Number(m[1].replace(',', '.')) / (m[2] ? Number(m[2].replace(',', '.')) : 1);
  return Number.isFinite(value) ? value : NaN;
}

/** Phân số tối giản có mẫu không quá 1000, hoặc null khi số không có dạng đó. */
export function toFraction(value: number): [number, number] | null {
  const tolerance = Math.max(1e-11, Math.abs(value) * 1e-12);
  for (let q = 1; q <= 1000; q++) {
    const p = Math.round(value * q);
    if (Math.abs(p) < 1e9 && Math.abs(value - p / q) < tolerance) return [p, q];
  }
  return null;
}

/** Số thập phân dùng dấu phẩy, dùng cho bảng và trục. */
export function plain(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (value !== 0 && (Math.abs(value) >= 1e9 || Math.abs(value) < 1e-4)) {
    const [m, e] = value.toExponential(3).split('e');
    return `${Number(m).toString().replace('.', ',')}·10^${Number(e)}`;
  }
  return Number(value.toFixed(digits)).toString().replace('.', ',');
}

/** LaTeX: số nguyên, số thập phân gọn, phân số, hoặc giá trị gần đúng. */
export function tex(value: number, digits = 4): string {
  const short = Number(value.toFixed(2));
  if (Math.abs(value - short) < 1e-12 && Math.abs(value) < 1e12)
    return short.toString().replace('.', '{,}');
  const f = toFraction(value);
  if (f) return `${f[0] < 0 ? '-' : ''}\\frac{${Math.abs(f[0])}}{${f[1]}}`;
  return plain(value, digits)
    .replace(',', '{,}')
    .replace('·', '\\cdot ')
    .replace(/\^(-?\d+)/, '^{$1}');
}

/** Bọc ngoặc cho số âm hoặc phân số khi nhân, lũy thừa. */
export function wrap(value: number): string {
  const s = tex(value);
  return s.startsWith('-') || s.includes('\\frac') ? `\\left(${s}\\right)` : s;
}

/** "= 1/3" hoặc "≈ 0,3333" tùy giá trị có viết đúng được hay không. */
export function equals(value: number): string {
  const exact = Math.abs(value - Number(value.toFixed(2))) < 1e-12 || toFraction(value);
  return (exact ? '= ' : '\\approx ') + tex(value);
}
