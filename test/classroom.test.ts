import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { equals, plain, readNumber, tex } from '../src/math/numbers';
import { findIndex, solveSequence, type SequenceInput } from '../src/math/sequences';
import { checkGroups, groupRaw, solveGrouped } from '../src/math/grouped';
import { makeQuestions, makeVersions, sheetTopics } from '../src/math/worksheet';
import { splitMathText } from '../src/math/shorthand';
import { makeBackup, readBackup } from '../src/board';

const rendered = new Set<string>();
function renders(text: string) {
  if (rendered.has(text)) return;
  rendered.add(text);
  for (const line of text.split('\n'))
    for (const part of splitMathText(line)) {
      if (part.type === 'math')
        expect(() => katex.renderToString(part.value, { throwOnError: true }), part.value).not.toThrow();
      else expect(part.value).not.toContain('$');
    }
  expect(text).not.toMatch(/NaN|undefined|Infinity/);
}
const seq = (over: Partial<SequenceInput>) =>
  solveSequence({ kind: 'csc', u1: 3, step: 4, expr: '', count: 10, ...over });

describe('Đọc và viết số', () => {
  it('nhận dấu phẩy, phân số và từ chối chữ', () => {
    expect(readNumber('1,5')).toBe(1.5);
    expect(readNumber(' -3/4 ')).toBe(-0.75);
    for (const bad of ['', 'abc', '1/0', '1//2', '--2']) expect(readNumber(bad)).toBeNaN();
  });
  it('viết phân số và số gần đúng', () => {
    expect(tex(1 / 3)).toBe('\\frac{1}{3}');
    expect(tex(-0.5)).toBe('-0{,}5');
    expect(equals(Math.SQRT2)).toBe('\\approx 1{,}4142');
    expect(plain(1234567890123)).toContain('10^12');
  });
});

describe('Dãy số', () => {
  it('cấp số cộng', () => {
    const r = seq({});
    expect(r.terms.slice(0, 3)).toEqual([3, 7, 11]);
    expect(r.terms[9]).toBe(39);
    expect(r.steps[2].body).toContain('=210');
    expect(r.steps[0].body).toContain('u_n=4n-1');
    expect(r.trend).toBe('Tăng');
  });
  it('cấp số nhân và tổng lùi vô hạn', () => {
    const r = seq({ kind: 'csn', u1: 1, step: 0.5, count: 5 });
    expect(r.terms[4]).toBe(0.0625);
    expect(r.steps[3].body).toContain('= 2');
    expect(seq({ kind: 'csn', step: 2 }).steps[3].body).toContain('không áp dụng');
    expect(seq({ kind: 'csn', step: 1, u1: 4, count: 6 }).steps[2].body).toContain('=24');
  });
  it('dãy theo công thức và truy hồi', () => {
    expect(seq({ kind: 'general', expr: '(2n+1)/(n+2)', count: 3 }).terms).toEqual([1, 5 / 4, 7 / 5]);
    expect(seq({ kind: 'recursive', expr: '2u + n', u1: 1, count: 4 }).terms).toEqual([1, 3, 8, 19]);
    expect(seq({ kind: 'general', expr: '3n-1' }).steps[1].body).toContain('cấp số cộng');
    expect(seq({ kind: 'general', expr: '(-1)^n', count: 6 }).trend).toBe('Không tăng, không giảm');
  });
  it('báo lỗi rõ ràng', () => {
    for (const expr of ['x+1', 'm*n', 'u+n', '1/(n-2)', 'alert(1)', ''])
      expect(seq({ kind: 'general', expr }).error, expr).toBeTruthy();
    expect(seq({ u1: NaN }).error).toBeTruthy();
    expect(seq({ kind: 'recursive', expr: 'u^9', u1: 99, count: 30 }).error).toBeTruthy();
  });
  it('tìm vị trí số hạng', () => {
    expect(findIndex('csc', 3, 4, 39)).toBe(10);
    expect(findIndex('csc', 3, 4, 40)).toBeNull();
    expect(findIndex('csn', 2, 3, 162)).toBe(5);
    expect(findIndex('csn', 2, -3, 54)).toBeNull();
    expect(findIndex('csn', 2, -3, -54)).toBe(4);
  });
  it('mọi lời giải hiển thị được', () => {
    for (const u1 of [-7, 0, 1 / 3, 2.5])
      for (const step of [-2, -0.5, 0, 1 / 3, 1, 3])
        for (const kind of ['csc', 'csn'] as const)
          for (const s of seq({ kind, u1, step, count: 12 }).steps) renders(s.body);
  });
});

describe('Số liệu ghép nhóm', () => {
  // Kiểm tra bằng tay: n = 42; Me = 40 + (21-14)/11*20; Q1 = 20 + (10,5-5)/9*20
  const groups = [5, 9, 12, 10, 6].map((count, i) => ({ from: 20 * i, to: 20 * i + 20, count }));
  it('khớp công thức sách giáo khoa', () => {
    const r = solveGrouped(groups);
    expect(r.n).toBe(42);
    expect(r.mean).toBeCloseTo((5 * 10 + 9 * 30 + 12 * 50 + 10 * 70 + 6 * 90) / 42);
    expect(r.median).toBeCloseTo(40 + (7 / 12) * 20);
    expect(r.q1).toBeCloseTo(20 + (5.5 / 9) * 20);
    expect(r.q3).toBeCloseTo(60 + (5.5 / 10) * 20);
    expect(r.modes[0]).toBeCloseTo(40 + (3 / 5) * 20);
    r.steps.forEach((s) => renders(s.body));
  });
  it('bỏ qua nhóm rỗng, xử lý mốt đặc biệt', () => {
    const make = (counts: number[]) => counts.map((count, i) => ({ from: i, to: i + 1, count }));
    expect(solveGrouped(make([0, 4, 0, 4])).median).toBeCloseTo(2);
    expect(solveGrouped(make([3, 3, 3])).modes).toEqual([]);
    expect(solveGrouped(make([5, 1, 5])).modes).toHaveLength(2);
    expect(solveGrouped(make([5, 5, 5, 1])).modes).toHaveLength(2);
    expect(solveGrouped([...make([1, 2]), { from: 2, to: 5, count: 9 }]).modes).toEqual([]);
  });
  it('từ chối bảng sai', () => {
    expect(checkGroups(groups)).toBeNull();
    expect(checkGroups(groups.slice(0, 1))).toBeTruthy();
    expect(checkGroups([groups[0], groups[2]])).toContain('nối tiếp');
    expect(checkGroups(groups.map((g) => ({ ...g, count: 0 })))).toBeTruthy();
    expect(checkGroups([{ ...groups[0], count: 1.5 }, groups[1]])).toBeTruthy();
  });
  it('ghép nhóm số liệu thô, lấy đầu mút trái', () => {
    expect(groupRaw('0 4,9 5; 9 10', 0, 5)).toEqual([
      { from: 0, to: 5, count: 2 },
      { from: 5, to: 10, count: 2 },
      { from: 10, to: 15, count: 1 },
    ]);
    expect((groupRaw('0.3 0.1', 0, 0.1) as { count: number }[]).map((g) => g.count)).toEqual([0, 1, 0, 1]);
    for (const bad of ['', '1 hai 3', '-1 2']) expect(typeof groupRaw(bad, 0, 5)).toBe('string');
    expect(typeof groupRaw('1 900', 0, 1)).toBe('string');
  });
});

describe('Phiếu bài tập', () => {
  it.each(sheetTopics.map((t) => t.id))('%s: bốn phương án khác nhau, công thức hợp lệ', (id) => {
    for (let seed = 1; seed <= 40; seed++)
      for (const q of makeQuestions([id], 4, seed)) {
        expect(new Set(q.options).size).toBe(4);
        [q.stem, q.why, ...q.options].forEach(renders);
      }
  });
  it('phương án xác suất luôn nằm từ 0 đến 1', () => {
    for (let seed = 1; seed <= 300; seed++)
      for (const q of makeQuestions(['probability'], 6, seed))
        for (const o of q.options) {
          const v = Number(o.replace(/\$/g, '').replace('{,}', '.').replace(/\\frac\{(\d+)\}\{(\d+)\}/, (_, x, y) => String(x / y)));
          expect(v, o).toBeGreaterThanOrEqual(0);
          expect(v, o).toBeLessThanOrEqual(1);
        }
  });
  it('đủ số câu, không trùng đề, cùng hạt giống cho cùng phiếu', () => {
    const all = sheetTopics.map((t) => t.id);
    for (let seed = 1; seed <= 30; seed++) {
      const list = makeQuestions(all, 40, seed);
      expect(list).toHaveLength(40);
      expect(new Set(list.map((q) => q.stem)).size).toBe(40);
    }
    expect(makeQuestions(all, 12, 9)).toEqual(makeQuestions(all, 12, 9));
    expect(makeQuestions([], 10, 1)).toEqual([]);
  });
  it('mã đề đảo thứ tự nhưng giữ đáp án đúng', () => {
    const base = makeQuestions(['trig', 'limit'], 10, 5);
    const answer = new Map(base.map((q) => [q.stem, q.options[q.correct]]));
    for (const v of makeVersions(base, 4, 5)) {
      expect(v.questions).toHaveLength(10);
      for (const q of v.questions) expect(q.options[q.correct]).toBe(answer.get(q.stem));
    }
  });
  it('đáp án tính lại độc lập là đúng', () => {
    const value = (s: string) =>
      Number(
        s.replace(/\$/g, '').replace('{,}', '.').replace(/^(-?)\\frac\{(\d+)\}\{(\d+)\}$/, (_, g, a, b) => g + a / b)
      );
    let checked = 0;
    for (let seed = 1; seed <= 60; seed++)
      for (const q of makeQuestions(['sequence', 'explog', 'limit', 'derivative'], 12, seed)) {
        const right = value(q.options[q.correct]);
        const n = (q.stem.match(/-?\d+/g) ?? []).map(Number);
        if (q.stem.startsWith('Cho cấp số cộng') && q.stem.includes('Số hạng')) {
          const [, u, d, k] = n;
          expect(right).toBe(u + (k - 1) * d);
          checked++;
        }
        const log = /log_\{(\d+)\}\(x([+-]\d+)\)=(\d+)/.exec(q.stem);
        if (log) {
          expect(Math.log(right + Number(log[2])) / Math.log(Number(log[1]))).toBeCloseTo(Number(log[3]));
          checked++;
        }
      }
    expect(checked).toBeGreaterThan(50);
  });
});

describe('Sao lưu', () => {
  const board = { number: 0, text: 'Đề', items: [], steps: [{ body: 'x', focus: 'SAB' }] };
  const store = (data: Record<string, unknown>) => ({
    getItem: (k: string) => (k.slice(10) in data ? JSON.stringify(data[k.slice(10)]) : null),
  });
  it('xuất rồi đọc lại đúng dữ liệu', () => {
    const shelf = [{ id: '1', title: 'Bài', board }];
    const back = readBackup(makeBackup(store({ board, shelf, names: 'An' })))!;
    expect(Object.fromEntries(back)['toan11.v2.shelf']).toBe(JSON.stringify(shelf));
    expect(back).toHaveLength(3);
  });
  it('bỏ mục sai kiểu, khóa lạ và tệp khác', () => {
    const file = (data: unknown) => JSON.stringify({ app: 'toan11-studio', version: 1, data });
    for (const bad of ['', '[]', '{"data":{}}', file({ board: { number: 99, text: '', items: [] } })])
      expect(readBackup(bad)).toBeNull();
    expect(readBackup(file({ names: 'An', notes: [], constructor: 'x', hack: 1 }))).toEqual([
      ['toan11.v2.names', '"An"'],
    ]);
  });
});
