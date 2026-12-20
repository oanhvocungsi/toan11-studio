import { tex } from './numbers';

export interface SheetQuestion {
  stem: string;
  options: string[];
  correct: number;
  why: string;
}
type Draft = { stem: string; right: string; wrong: string[]; why: string };
type Rng = () => number;

/** Bộ sinh số giả ngẫu nhiên có hạt giống, để cùng một mã luôn cho cùng một phiếu. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r: Rng, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, list: readonly T[]) => list[int(r, 0, list.length - 1)];
const nonzero = (r: Rng, lo: number, hi: number) => {
  let v = 0;
  while (!v) v = int(r, lo, hi);
  return v;
};
export function shuffle<T>(r: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(r, 0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const $ = (s: string) => `$${s}$`;
const num = (v: number) => $(tex(v));
/** Đáp án số: các phương án sai là lỗi thường gặp, phần thiếu được bù bằng số lân cận. */
function numeric(stem: string, right: number, wrong: number[], why: string): Draft {
  return { stem, right: num(right), wrong: [...wrong, right + 1, right - 1, right + 2, right + 3].map(num), why };
}
const signed = (v: number) => (v < 0 ? `-${Math.abs(v)}` : `+${v}`);
const coef = (v: number, x: string) => (v === 1 ? x : v === -1 ? `-${x}` : `${v}${x}`);

export const sheetTopics: { id: string; name: string; make: ((r: Rng) => Draft)[] }[] = [
  {
    id: 'trig',
    name: 'Lượng giác',
    make: [
      (r) => {
        const k = int(r, 2, 8);
        const f = pick(r, ['sin', 'cos']);
        const period = (p: number, q: number) => {
          const g = p % q === 0 ? q : q % p === 0 ? p : 1;
          const a = p / g,
            b = q / g;
          const top = a === 1 ? '\\pi' : `${a}\\pi`;
          return $(b === 1 ? top : `\\frac{${top}}{${b}}`);
        };
        return {
          stem: `Chu kì tuần hoàn của hàm số $y=\\${f} ${k}x$ là`,
          right: period(2, k),
          wrong: [period(1, k), $('2\\pi'), $(`${2 * k}\\pi`), $(`${k}\\pi`), period(1, 2 * k)],
          why: `Hàm số $y=\\${f} ax$ có chu kì $T=\\frac{2\\pi}{|a|}$ với $a=${k}$.`,
        };
      },
      (r) => {
        const a = int(r, 2, 6);
        const b = nonzero(r, -6, 6);
        return numeric(
          `Giá trị lớn nhất của hàm số $y=${a}\\sin x${signed(b)}$ là`,
          a + b,
          [b - a, a - b, a, b],
          `Vì $-1\\le\\sin x\\le 1$ nên $y\\le ${a}${signed(b)}=${a + b}$, dấu bằng khi $\\sin x=1$.`
        );
      },
      (r) => {
        const [c, value] = pick(r, [
          [3, 5],
          [5, 13],
          [8, 17],
          [7, 25],
        ] as const);
        const s = Math.sqrt(value * value - c * c);
        return {
          stem: `Cho $\\sin\\alpha=\\frac{${c}}{${value}}$ và $\\frac{\\pi}{2}<\\alpha<\\pi$. Giá trị $\\cos\\alpha$ bằng`,
          right: $(`-\\frac{${s}}{${value}}`),
          wrong: [$(`\\frac{${s}}{${value}}`), $(`-\\frac{${c}}{${s}}`), $(`\\frac{${value - c}}{${value}}`)],
          why: `$\\cos^2\\alpha=1-\\sin^2\\alpha=\\frac{${s * s}}{${value * value}}$. Góc $\\alpha$ ở góc phần tư II nên $\\cos\\alpha<0$.`,
        };
      },
    ],
  },
  {
    id: 'sequence',
    name: 'Cấp số cộng, cấp số nhân',
    make: [
      (r) => {
        const u = int(r, -5, 9),
          d = nonzero(r, -4, 6),
          n = int(r, 8, 25);
        return numeric(
          `Cho cấp số cộng có $u_1=${u}$, công sai $d=${d}$. Số hạng $u_{${n}}$ bằng`,
          u + (n - 1) * d,
          [u + n * d, u + (n - 2) * d, u * (n - 1) + d],
          `$u_{${n}}=u_1+${n - 1}d=${u + (n - 1) * d}$.`
        );
      },
      (r) => {
        const u = int(r, 1, 9),
          d = int(r, 1, 6),
          n = 2 * int(r, 4, 10);
        const s = (n * (2 * u + (n - 1) * d)) / 2;
        return numeric(
          `Cho cấp số cộng có $u_1=${u}$, $d=${d}$. Tổng ${n} số hạng đầu bằng`,
          s,
          [2 * s, s + (n * d) / 2, s - (n * d) / 2],
          `$S_{${n}}=\\frac{${n}(2u_1+${n - 1}d)}{2}=${s}$.`
        );
      },
      (r) => {
        const u = int(r, 1, 5),
          q = pick(r, [-3, -2, 2, 3]),
          n = int(r, 4, 6);
        const v = u * q ** (n - 1);
        return numeric(
          `Cho cấp số nhân có $u_1=${u}$, công bội $q=${q}$. Số hạng $u_{${n}}$ bằng`,
          v,
          [v * q, v / q, -v, u + (n - 1) * q],
          `$u_{${n}}=u_1q^{${n - 1}}=${v}$.`
        );
      },
      (r) => {
        const b = int(r, 2, 5),
          u = int(r, 1, 9) * (b - 1);
        return numeric(
          `Tổng của cấp số nhân lùi vô hạn có $u_1=${u}$, $q=\\frac{1}{${b}}$ bằng`,
          (u * b) / (b - 1),
          [u * b, (u * b) / (b + 1), u / (b - 1)],
          `$S=\\frac{u_1}{1-q}=\\frac{${u}}{1-\\frac{1}{${b}}}=${tex((u * b) / (b - 1))}$.`
        );
      },
    ],
  },
  {
    id: 'limit',
    name: 'Giới hạn',
    make: [
      (r) => {
        const a = nonzero(r, -5, 5);
        let b = nonzero(r, -6, 6);
        if (b === a) b = a + 7;
        const s = -(a + b);
        const top = `x^2${s ? (Math.abs(s) === 1 ? (s < 0 ? '-x' : '+x') : signed(s) + 'x') : ''}${signed(a * b)}`;
        return numeric(
          `Giới hạn $\\lim\\limits_{x\\to ${a}}\\frac{${top}}{x${signed(-a)}}$ bằng`,
          a - b,
          [a + b, b - a, 0],
          `Tử số bằng $(x${signed(-a)})(x${signed(-b)})$. Rút gọn rồi thay $x=${a}$ được $${a - b}$.`
        );
      },
      (r) => {
        const a = nonzero(r, -7, 7),
          b = nonzero(r, -6, 6),
          c = int(r, 2, 6),
          d = nonzero(r, -6, 6);
        return numeric(
          `Giới hạn $\\lim\\frac{${coef(a, 'n')}${signed(b)}}{${c}n${signed(d)}}$ bằng`,
          a / c,
          [b / d, c / a, 0, a],
          `Chia cả tử và mẫu cho $n$, giới hạn bằng tỉ số hệ số của $n$, tức là $${tex(a / c)}$.`
        );
      },
    ],
  },
  {
    id: 'explog',
    name: 'Mũ và lôgarit',
    make: [
      (r) => {
        const a = pick(r, [2, 3, 5]),
          c = int(r, 2, a === 5 ? 3 : 4),
          b = nonzero(r, -7, 7);
        return numeric(
          `Nghiệm của phương trình $\\log_{${a}}(x${signed(b)})=${c}$ là $x$ bằng`,
          a ** c - b,
          [a ** c + b, a * c - b, c ** a - b],
          `Điều kiện $x${signed(b)}>0$. Ta có $x${signed(b)}=${a}^{${c}}=${a ** c}$ nên $x=${a ** c - b}$.`
        );
      },
      (r) => {
        const a = pick(r, [2, 3, 5]),
          k = int(r, 2, 4),
          b = nonzero(r, -6, 6);
        return numeric(
          `Nghiệm của phương trình $${a}^{x${signed(b)}}=${a ** k}$ là $x$ bằng`,
          k - b,
          [k + b, a ** k - b, b - k],
          `$${a ** k}=${a}^{${k}}$ nên $x${signed(b)}=${k}$, suy ra $x=${k - b}$.`
        );
      },
      (r) => {
        const a = pick(r, [2, 3]),
          m = int(r, 2, 5),
          p = int(r, 2, 5);
        return numeric(
          `Cho $\\log_a b=${m}$ với $a>0,\\ a\\ne 1,\\ b>0$. Giá trị $\\log_a\\left(a^{${a}}b^{${p}}\\right)$ bằng`,
          a + p * m,
          [a * p * m, a + p + m, a * m + p],
          `$\\log_a(a^{${a}}b^{${p}})=${a}+${p}\\log_a b=${a + p * m}$.`
        );
      },
    ],
  },
  {
    id: 'derivative',
    name: 'Đạo hàm',
    make: [
      (r) => {
        const a = nonzero(r, -3, 3),
          b = nonzero(r, -5, 5),
          c = nonzero(r, -7, 7),
          x = pick(r, [-2, -1, 1, 2]);
        const v = 3 * a * x * x + 2 * b * x + c;
        const mid = Math.abs(b) === 1 ? (b < 0 ? '-x^2' : '+x^2') : signed(b) + 'x^2';
        const last = Math.abs(c) === 1 ? (c < 0 ? '-x' : '+x') : signed(c) + 'x';
        return numeric(
          `Cho $f(x)=${coef(a, 'x^3')}${mid}${last}$. Giá trị $f'(${x})$ bằng`,
          v,
          [a * x ** 3 + b * x * x + c * x, v - c, 3 * a * x * x + b * x + c],
          `$f'(x)=${3 * a}x^2${signed(2 * b)}x${signed(c)}$, thay $x=${x}$ được $${v}$.`
        );
      },
      (r) => {
        const b = nonzero(r, -5, 5),
          c = int(r, 1, 6),
          x = nonzero(r, -3, 3);
        const k = 2 * x + b,
          y = x * x + b * x + c;
        const m = y - k * x;
        const line = (p: number, q: number) =>
          $(`y=${p === 0 ? q : coef(p, 'x') + (q ? signed(q) : '')}`);
        const mid = Math.abs(b) === 1 ? (b < 0 ? '-x' : '+x') : signed(b) + 'x';
        return {
          stem: `Phương trình tiếp tuyến của đồ thị $y=x^2${mid}+${c}$ tại điểm có hoành độ $x_0=${x}$ là`,
          right: line(k, m),
          wrong: [line(k, y), line(-k, m), line(k, -m), line(k + 1, m), line(k, m + 1), line(k, m - 2)],
          why: `$y'=2x${signed(b)}$ nên hệ số góc là $${k}$, $y_0=${y}$. Tiếp tuyến: $y=${k}(x${signed(-x)})${signed(y)}$.`,
        };
      },
    ],
  },
  {
    id: 'probability',
    name: 'Xác suất',
    make: [
      (r) => {
        const a = int(r, 2, 8),
          b = int(r, 2, 8);
        return numeric(
          `Cho $A$, $B$ là hai biến cố độc lập với $P(A)=${tex(a / 10)}$, $P(B)=${tex(b / 10)}$. Xác suất $P(AB)$ bằng`,
          (a * b) / 100,
          [(a + b) / 20, (a + b) / 10 - (a * b) / 100, 1 - (a * b) / 100, (a * b) / 200, a / 10],
          `Hai biến cố độc lập nên $P(AB)=P(A)\\cdot P(B)=${tex((a * b) / 100)}$.`
        );
      },
      (r) => {
        const a = int(r, 3, 8),
          b = int(r, 3, 8);
        const v = Number((1 - (1 - a / 10) * (1 - b / 10)).toFixed(2));
        return numeric(
          `Hai xạ thủ bắn độc lập, xác suất trúng đích lần lượt là $${tex(a / 10)}$ và $${tex(b / 10)}$. Xác suất có ít nhất một người bắn trúng là`,
          v,
          [(a * b) / 100, Number((1 - v).toFixed(2)), (a + b) / 20, v / 2, a / 10, b / 10],
          `Biến cố đối là cả hai cùng trượt: $1-(1-${tex(a / 10)})(1-${tex(b / 10)})=${tex(v)}$.`
        );
      },
    ],
  },
  {
    id: 'stats',
    name: 'Thống kê ghép nhóm',
    make: [
      (r) => {
        const start = 10 * int(r, 1, 5),
          w = pick(r, [4, 10, 20]);
        const right = [start + w, start + 2 * w];
        const name = (a: number, b: number) => $(`[${a};\\,${b})`);
        const c = [int(r, 3, 6), int(r, 12, 16), int(r, 7, 10), int(r, 2, 5)];
        return {
          stem: `Mẫu số liệu ghép nhóm có các nhóm ${c.map((_, i) => name(start + i * w, start + (i + 1) * w)).join(', ')} với tần số lần lượt là ${c.join('; ')}. Nhóm chứa mốt là`,
          right: name(right[0], right[1]),
          wrong: [0, 2, 3].map((i) => name(start + i * w, start + (i + 1) * w)),
          why: `Nhóm có tần số lớn nhất ($${c[1]}$) là ${name(right[0], right[1])}.`,
        };
      },
      (r) => {
        const a = int(r, 2, 8),
          c = int(r, 2, 8),
          b = int(r, 2, 8) * 2 + ((a + c) % 2);
        const n = a + b + c;
        const v = (a * 5 + b * 15 + c * 25) / n;
        return numeric(
          `Mẫu số liệu ghép nhóm có ba nhóm $[0;\\,10)$, $[10;\\,20)$, $[20;\\,30)$ với tần số lần lượt là ${a}; ${b}; ${c}. Số trung bình của mẫu bằng`,
          v,
          [(a * 10 + b * 20 + c * 30) / n, (b * 10 + c * 20) / n, n / 3],
          `$\\overline{x}=\\frac{${a}\\cdot5+${b}\\cdot15+${c}\\cdot25}{${n}}=${tex(v)}$.`
        );
      },
    ],
  },
  {
    id: 'geometry',
    name: 'Quan hệ vuông góc, thể tích',
    make: [
      (r) => {
        const a = int(r, 2, 6),
          h = 3 * int(r, 1, 5);
        const v = (a * a * h) / 3;
        return numeric(
          `Khối chóp S.ABCD có đáy là hình vuông cạnh $${a}$, $SA\\perp(ABCD)$ và $SA=${h}$. Thể tích khối chóp bằng`,
          v,
          [3 * v, (3 * v) / 2, (4 * a * h) / 3],
          `$V=\\frac13\\cdot ${a}^2\\cdot ${h}=${v}$.`
        );
      },
      (r) => {
        const [a, b, c] = pick(r, [
          [3, 4, 5],
          [5, 12, 13],
          [6, 8, 10],
          [8, 15, 17],
        ] as const);
        return numeric(
          `Hình chóp S.ABC có $SA\\perp(ABC)$, $SA=${a}$, $AB=${b}$. Độ dài $SB$ bằng`,
          c,
          [a + b, b - a, b],
          `$SA\\perp AB$ nên $SB=\\sqrt{${a}^2+${b}^2}=${c}$.`
        );
      },
      (r) => {
        const [k, deg] = pick(r, [
          ['', 45],
          ['\\sqrt3', 60],
          ['\\frac{\\sqrt3}{3}', 30],
        ] as const);
        return {
          stem: `Hình chóp S.ABC có $SA\\perp(ABC)$, $AB=a$, $SA=${k ? (k.startsWith('\\frac') ? '\\frac{a\\sqrt3}{3}' : 'a\\sqrt3') : 'a'}$. Góc giữa $SB$ và mặt phẳng $(ABC)$ bằng`,
          right: $(`${deg}^\\circ`),
          wrong: [30, 45, 60, 90].filter((d) => d !== deg).map((d) => $(`${d}^\\circ`)),
          why: `Góc cần tìm là $\\widehat{SBA}$, $\\tan\\widehat{SBA}=\\frac{SA}{AB}$ nên góc bằng $${deg}^\\circ$.`,
        };
      },
    ],
  },
];

/** Sinh danh sách câu hỏi, chia đều các chủ đề đã chọn và không lặp đề. */
export function makeQuestions(topicIds: string[], count: number, seed: number): SheetQuestion[] {
  const topics = sheetTopics.filter((t) => topicIds.includes(t.id));
  if (!topics.length) return [];
  const r = seeded(seed);
  const seen = new Set<string>();
  const out: SheetQuestion[] = [];
  for (let tries = 0; out.length < count && tries < count * 40; tries++) {
    const topic = topics[out.length % topics.length];
    const turn = Math.floor(out.length / topics.length) + tries;
    const draft = topic.make[turn % topic.make.length](r);
    const wrong = [...new Set(draft.wrong)].filter((w) => w !== draft.right).slice(0, 3);
    if (seen.has(draft.stem) || wrong.length < 3) continue;
    seen.add(draft.stem);
    const options = shuffle(r, [draft.right, ...wrong]);
    out.push({ stem: draft.stem, options, correct: options.indexOf(draft.right), why: draft.why });
  }
  return out;
}

/** Mã đề: giữ nguyên bộ câu, đảo thứ tự câu và phương án. Mã đầu tiên giữ thứ tự gốc. */
export function makeVersions(questions: SheetQuestion[], versions: number, seed: number) {
  return Array.from({ length: versions }, (_, v) => {
    if (!v) return { code: 101, questions };
    const r = seeded(seed * 31 + v);
    return {
      code: 101 + v,
      questions: shuffle(r, questions).map((q) => {
        const options = shuffle(r, q.options);
        return { ...q, options, correct: options.indexOf(q.options[q.correct]) };
      }),
    };
  });
}
