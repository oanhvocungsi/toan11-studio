import { compileMathExpression } from './trigAndLimits';
import { equals, tex, wrap } from './numbers';

export type SequenceKind = 'csc' | 'csn' | 'general' | 'recursive';
export interface SequenceInput {
  kind: SequenceKind;
  u1: number;
  /** Công sai d hoặc công bội q */
  step: number;
  /** Biểu thức theo n, hoặc theo u và n với dãy truy hồi */
  expr: string;
  count: number;
}
export interface Step {
  title: string;
  body: string;
}
export interface SequenceResult {
  terms: number[];
  steps: Step[];
  trend: string;
  error?: string;
}

const letter = (name: string) => new RegExp(`(?<![a-zA-Z])${name}(?![a-zA-Z])`, 'g');

function compile(kind: SequenceKind, expr: string) {
  const text = expr.replace(/\bu_n\b/g, 'u');
  // Bộ biên dịch có sẵn chỉ nhận hai biến x và m, nên người dùng không được gõ hai biến đó ở đây.
  if (letter('x').test(text) || letter('m').test(text)) return { error: 'Chỉ dùng biến n (và u với dãy truy hồi).' };
  if (kind === 'general') {
    if (letter('u').test(text)) return { error: 'Số hạng tổng quát chỉ dùng biến n.' };
    const f = compileMathExpression(text.replace(letter('n'), '(x)'));
    return f.error ? { error: 'Biểu thức chưa hợp lệ. Thử (2n+1)/(n+2).' } : { at: (n: number) => f.evaluate(n) };
  }
  const f = compileMathExpression(text.replace(letter('u'), '(x)').replace(letter('n'), '(m)'));
  return f.error
    ? { error: 'Biểu thức chưa hợp lệ. Thử u/2 + 1 hoặc u + n.' }
    : { next: (u: number, n: number) => f.evaluate(u, n) };
}

/** Nhận xét trên các số hạng đã tính. Chỉ là quan sát, không thay cho chứng minh. */
export function observeTrend(terms: number[]): string {
  if (terms.length < 2) return 'Chưa đủ số hạng để nhận xét';
  const tol = (a: number, b: number) => 1e-12 * Math.max(1, Math.abs(a), Math.abs(b));
  const diffs = terms.slice(1).map((v, i) => (Math.abs(v - terms[i]) <= tol(v, terms[i]) ? 0 : v - terms[i]));
  if (diffs.every((d) => d === 0)) return 'Không đổi';
  if (diffs.every((d) => d > 0)) return 'Tăng';
  if (diffs.every((d) => d < 0)) return 'Giảm';
  return 'Không tăng, không giảm';
}

export function solveSequence({ kind, u1, step, expr, count }: SequenceInput): SequenceResult {
  const fail = (error: string): SequenceResult => ({ terms: [], steps: [], trend: '', error });
  const n = Math.max(2, Math.min(30, Math.round(count) || 2));
  if (kind !== 'general' && !Number.isFinite(u1)) return fail('Nhập u₁ là một số, ví dụ 3 hoặc 1/2.');
  if ((kind === 'csc' || kind === 'csn') && !Number.isFinite(step))
    return fail(kind === 'csc' ? 'Nhập công sai d là một số.' : 'Nhập công bội q là một số.');

  const terms: number[] = [];
  const steps: Step[] = [];
  if (kind === 'csc') {
    for (let i = 0; i < n; i++) terms.push(u1 + i * step);
    const sum = (n * (2 * u1 + (n - 1) * step)) / 2;
    const b = u1 - step;
    const linear =
      step === 0
        ? tex(u1)
        : `${step === 1 ? '' : step === -1 ? '-' : tex(step)}n${b === 0 ? '' : (b < 0 ? '-' : '+') + tex(Math.abs(b))}`;
    steps.push(
      { title: 'Công thức số hạng tổng quát', body: `$$u_n=u_1+(n-1)d$$\nThay $u_1=${tex(u1)}$, $d=${tex(step)}$ ta được $u_n=${linear}$.` },
      {
        title: `Tính số hạng thứ ${n}`,
        body: `$$u_{${n}}=${tex(u1)}+(${n}-1)\\cdot ${wrap(step)}=${tex(terms[n - 1])}$$`,
      },
      {
        title: `Tổng ${n} số hạng đầu`,
        body: `$$S_n=\\frac{n(u_1+u_n)}{2}$$\n$$S_{${n}}=\\frac{${n}\\left(${tex(u1)}+${wrap(terms[n - 1])}\\right)}{2}=${tex(sum)}$$`,
      },
      {
        title: 'Tính chất cần nhớ',
        body: `Mỗi số hạng (trừ hai đầu) là trung bình cộng của hai số hạng kề: $u_k=\\frac{u_{k-1}+u_{k+1}}{2}$.\nThử với $k=2$: $\\frac{${tex(u1)}+${wrap(u1 + 2 * step)}}{2}=${tex(u1 + step)}=u_2$.`,
      }
    );
  } else if (kind === 'csn') {
    for (let i = 0; i < n; i++) terms.push(u1 * step ** i);
    const sum = step === 1 ? n * u1 : (u1 * (1 - step ** n)) / (1 - step);
    steps.push(
      {
        title: 'Công thức số hạng tổng quát',
        body: `$$u_n=u_1\\cdot q^{n-1}$$\nThay $u_1=${tex(u1)}$, $q=${tex(step)}$ ta được $u_n=${tex(u1)}\\cdot ${wrap(step)}^{n-1}$.`,
      },
      {
        title: `Tính số hạng thứ ${n}`,
        body: `$$u_{${n}}=${tex(u1)}\\cdot ${wrap(step)}^{${n - 1}}${equals(terms[n - 1])}$$`,
      },
      {
        title: `Tổng ${n} số hạng đầu`,
        body:
          step === 1
            ? `Vì $q=1$ nên $S_n=n\\cdot u_1$.\n$$S_{${n}}=${n}\\cdot ${wrap(u1)}=${tex(sum)}$$`
            : `Vì $q\\ne 1$ nên\n$$S_n=\\frac{u_1(1-q^n)}{1-q}$$\n$$S_{${n}}=\\frac{${tex(u1)}\\left(1-${wrap(step)}^{${n}}\\right)}{1-${wrap(step)}}${equals(sum)}$$`,
      },
      {
        title: 'Tổng cấp số nhân lùi vô hạn',
        body:
          step !== 0 && Math.abs(step) < 1 && u1 !== 0
            ? `Vì $|q|=${tex(Math.abs(step))}<1$ nên $\\lim u_n=0$ và\n$$S=\\frac{u_1}{1-q}=\\frac{${tex(u1)}}{1-${wrap(step)}}${equals(u1 / (1 - step))}$$`
            : `Công thức $S=\\frac{u_1}{1-q}$ chỉ dùng cho cấp số nhân lùi vô hạn, tức là $|q|<1$. Ở đây $|q|=${tex(Math.abs(step))}$ nên không áp dụng.`,
      }
    );
  } else {
    const f = compile(kind, expr);
    if (f.error) return fail(f.error);
    if (kind === 'general') for (let i = 1; i <= n; i++) terms.push(f.at!(i));
    else {
      terms.push(u1);
      for (let i = 1; i < n; i++) terms.push(f.next!(terms[i - 1], i));
    }
    const bad = terms.findIndex((v) => !Number.isFinite(v));
    if (bad >= 0) return fail(`Không tính được u${bad + 1}. Kiểm tra mẫu số, căn hoặc giảm số lượng số hạng.`);
    const shown = terms.slice(0, 4).map((v, i) => `$u_{${i + 1}}${equals(v)}$`);
    const gaps = terms.slice(1).map((v, i) => v - terms[i]);
    const ratios = terms.slice(1).map((v, i) => v / terms[i]);
    const same = (list: number[]) =>
      list.every((v) => Number.isFinite(v) && Math.abs(v - list[0]) <= 1e-9 * Math.max(1, Math.abs(list[0])));
    const last = terms.length;
    steps.push(
      { title: 'Tính vài số hạng đầu', body: shown.join('\n') },
      {
        title: 'Thử nhận dạng',
        body: same(gaps)
          ? `${last} số hạng đầu có hiệu không đổi, $d=${tex(gaps[0])}$. Hãy chứng minh $u_{n+1}-u_n$ không phụ thuộc n để kết luận đây là cấp số cộng.`
          : same(ratios)
            ? `${last} số hạng đầu có tỉ số không đổi, $q=${tex(ratios[0])}$. Hãy chứng minh $\\frac{u_{n+1}}{u_n}$ không phụ thuộc n để kết luận đây là cấp số nhân.`
            : 'Hiệu và tỉ số của hai số hạng liên tiếp đều thay đổi, nên dãy không phải cấp số cộng hay cấp số nhân.',
      },
      {
        title: 'Quan sát sự hội tụ',
        body: `Khoảng cách giữa hai số hạng cuối là $|u_{${last}}-u_{${last - 1}}|${equals(Math.abs(gaps[last - 2]))}$. Khoảng cách nhỏ dần là gợi ý để dự đoán giới hạn, chưa phải chứng minh.`,
      }
    );
  }
  if (terms.some((v) => !Number.isFinite(v))) return fail('Số hạng quá lớn. Hãy giảm số lượng số hạng.');
  return { terms, steps, trend: observeTrend(terms) };
}

/** Vị trí n sao cho u_n = value trong cấp số cộng hoặc cấp số nhân. */
export function findIndex(kind: 'csc' | 'csn', u1: number, step: number, value: number): number | null {
  if (![u1, step, value].every(Number.isFinite)) return null;
  let n: number;
  if (kind === 'csc') {
    if (step === 0) return value === u1 ? 1 : null;
    n = (value - u1) / step + 1;
  } else {
    if (value === u1) return 1;
    if (u1 === 0 || value === 0 || step === 0) return u1 !== 0 && value === 0 && step === 0 ? 2 : null;
    if (Math.abs(step) === 1) return step === -1 && value === -u1 ? 2 : null;
    n = Math.log(Math.abs(value / u1)) / Math.log(Math.abs(step)) + 1;
  }
  const k = Math.round(n);
  if (k < 1 || Math.abs(n - k) > 1e-7) return null;
  const check = kind === 'csc' ? u1 + (k - 1) * step : u1 * step ** (k - 1);
  return Math.abs(check - value) <= 1e-9 * Math.max(1, Math.abs(value)) ? k : null;
}
