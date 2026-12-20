import { equals, tex } from './numbers';
import type { Step } from './sequences';

export interface Group {
  from: number;
  to: number;
  count: number;
}
export interface GroupedResult {
  n: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  modes: number[];
  cumulative: number[];
  steps: Step[];
}

const name = (g: Group) => `[${tex(g.from)};\\,${tex(g.to)})`;

export function checkGroups(groups: Group[]): string | null {
  if (groups.length < 2) return 'Cần ít nhất hai nhóm.';
  for (const [i, g] of groups.entries()) {
    if (![g.from, g.to, g.count].every(Number.isFinite)) return `Nhóm ${i + 1} còn ô trống hoặc sai số.`;
    if (g.to <= g.from) return `Nhóm ${i + 1} có đầu mút phải không lớn hơn đầu mút trái.`;
    if (g.count < 0 || !Number.isInteger(g.count)) return `Tần số nhóm ${i + 1} phải là số tự nhiên.`;
    if (i && Math.abs(g.from - groups[i - 1].to) > 1e-9) return `Nhóm ${i + 1} chưa nối tiếp nhóm ${i}.`;
  }
  return groups.some((g) => g.count > 0) ? null : 'Cỡ mẫu đang bằng 0.';
}

/** Công thức SGK Toán 11: tứ phân vị thứ k của mẫu số liệu ghép nhóm. */
function quantile(groups: Group[], k: 1 | 2 | 3) {
  const n = groups.reduce((s, g) => s + g.count, 0);
  const target = (k * n) / 4;
  let before = 0;
  let p = 0;
  while (p < groups.length - 1 && before + groups[p].count < target) before += groups[p++].count;
  const g = groups[p];
  return { value: g.from + ((target - before) / g.count) * (g.to - g.from), p, before, target, g };
}

export function solveGrouped(groups: Group[]): GroupedResult {
  const n = groups.reduce((s, g) => s + g.count, 0);
  let run = 0;
  const cumulative = groups.map((g) => (run += g.count));
  const mids = groups.map((g) => (g.from + g.to) / 2);
  const total = groups.reduce((s, g, i) => s + g.count * mids[i], 0);
  const mean = total / n;
  const steps: Step[] = [
    {
      title: 'Số trung bình',
      body: `Lấy giá trị đại diện là trung điểm mỗi nhóm: ${mids.map((c) => `$${tex(c)}$`).join('; ')}.\n$$\\overline{x}=\\frac{${groups
        .map((g, i) => `${g.count}\\cdot ${tex(mids[i])}`)
        .join('+')}}{${n}}${equals(mean)}$$`,
    },
  ];
  const explain = (k: 1 | 2 | 3) => {
    const r = quantile(groups, k);
    const symbol = k === 2 ? 'M_e' : `Q_${k}`;
    const share = k === 2 ? '\\frac{n}{2}' : k === 1 ? '\\frac{n}{4}' : '\\frac{3n}{4}';
    steps.push({
      title: k === 2 ? 'Trung vị' : `Tứ phân vị thứ ${k === 1 ? 'nhất' : 'ba'}`,
      body: `Cỡ mẫu $n=${n}$, $${share}=${tex(r.target)}$. Nhóm đầu tiên có tần số tích lũy không nhỏ hơn $${tex(r.target)}$ là $${name(r.g)}$. Các nhóm trước đó có tổng tần số $${r.before}$.\n$$${symbol}=${tex(r.g.from)}+\\frac{${tex(r.target)}-${r.before}}{${r.g.count}}\\cdot ${tex(r.g.to - r.g.from)}${equals(r.value)}$$`,
    });
    return r.value;
  };
  const median = explain(2);
  const q1 = explain(1);
  const q3 = explain(3);

  const width = groups[0].to - groups[0].from;
  const even = groups.every((g) => Math.abs(g.to - g.from - width) < 1e-9);
  const max = Math.max(...groups.map((g) => g.count));
  const modes: number[] = [];
  const lines: string[] = [];
  if (!even) lines.push('Công thức mốt trong SGK yêu cầu các nhóm có độ dài bằng nhau. Bảng này chưa thỏa mãn.');
  else if (groups.every((g) => g.count === max)) lines.push('Các nhóm có tần số bằng nhau nên không xác định mốt.');
  else
    for (const [i, g] of groups.entries()) {
      if (g.count !== max) continue;
      const prev = groups[i - 1]?.count ?? 0;
      const next = groups[i + 1]?.count ?? 0;
      const sum = 2 * max - prev - next;
      if (!sum) {
        lines.push(`Nhóm $${name(g)}$ có hai nhóm kề cùng tần số lớn nhất nên công thức không áp dụng.`);
        continue;
      }
      const value = g.from + ((max - prev) / sum) * width;
      modes.push(value);
      lines.push(
        `Nhóm chứa mốt là $${name(g)}$ với tần số $${max}$. Tần số nhóm trước là $${prev}$, nhóm sau là $${next}$.\n$$M_o=${tex(g.from)}+\\frac{${max}-${prev}}{(${max}-${prev})+(${max}-${next})}\\cdot ${tex(width)}${equals(value)}$$`
      );
    }
  steps.push({ title: 'Mốt', body: lines.join('\n') });
  return { n, mean, median, q1, q3, modes, cumulative, steps };
}

/** Ghép nhóm dãy số liệu thô thành các nhóm [a; b) có độ dài bằng nhau. */
export function groupRaw(text: string, start: number, width: number): Group[] | string {
  const tokens = text.split(/[\s;]+/).filter(Boolean);
  const values = tokens.map((t) => Number(t.replace(',', '.')));
  if (!values.length) return 'Dán dãy số liệu, cách nhau bằng dấu cách hoặc dấu chấm phẩy.';
  const bad = values.findIndex((v) => !Number.isFinite(v));
  if (bad >= 0) return `Không đọc được “${tokens[bad]}”.`;
  if (!Number.isFinite(start) || !(width > 0)) return 'Đầu mút trái và độ dài nhóm phải là số, độ dài lớn hơn 0.';
  if (Math.min(...values) < start) return `Có số liệu nhỏ hơn đầu mút trái ${start}.`;
  const at = (v: number) => Math.floor((v - start) / width + 1e-9);
  const size = Math.max(2, Math.max(...values.map(at)) + 1);
  if (size > 15) return 'Quá 15 nhóm. Hãy tăng độ dài nhóm.';
  const round = (v: number) => Number(v.toFixed(8));
  return Array.from({ length: size }, (_, i) => ({
    from: round(start + i * width),
    to: round(start + (i + 1) * width),
    count: values.filter((v) => at(v) === i).length,
  }));
}
