import { useMemo, useState } from 'react';
import { findIndex, solveSequence, type SequenceKind } from '../math/sequences';
import { plain, readNumber } from '../math/numbers';
import { useSaved } from '../storage';
import { StepList } from './StepList';

const kinds: [SequenceKind, string][] = [
  ['csc', 'Cấp số cộng'],
  ['csn', 'Cấp số nhân'],
  ['general', 'Theo công thức uₙ'],
  ['recursive', 'Truy hồi'],
];
type Form = {
  kind: SequenceKind;
  u1: string;
  d: string;
  q: string;
  general: string;
  next: string;
  count: number;
};
const initial: Form = {
  kind: 'csc',
  u1: '3',
  d: '4',
  q: '1/2',
  general: '(2n+1)/(n+2)',
  next: 'u/2 + 1',
  count: 10,
};
const examples: [string, Partial<Form>][] = [
  ['Ghế rạp hát: hàng đầu 20, mỗi hàng thêm 2', { kind: 'csc', u1: '20', d: '2', count: 15 }],
  ['Gửi 100 triệu, lãi kép 6%/năm', { kind: 'csn', u1: '100', q: '1,06', count: 10 }],
  ['Cấp số nhân lùi vô hạn', { kind: 'csn', u1: '1', q: '1/2', count: 8 }],
  ['Dãy đan dấu', { kind: 'general', general: '(-1)^n / n', count: 12 }],
  ['Dãy tiến dần tới e', { kind: 'general', general: '(1 + 1/n)^n', count: 20 }],
  ['Dãy truy hồi hội tụ', { kind: 'recursive', u1: '10', next: 'u/2 + 1', count: 12 }],
];

function Chart({ terms }: { terms: number[] }) {
  const W = 640,
    H = 280,
    left = 78,
    bottom = 34;
  const lo = Math.min(0, ...terms),
    hi = Math.max(0, ...terms);
  const span = hi - lo || 1;
  const x = (i: number) => left + 14 + (i * (W - left - 34)) / Math.max(1, terms.length - 1);
  const y = (v: number) => 16 + ((hi - v) / span) * (H - bottom - 30);
  const ticks = Array.from({ length: 5 }, (_, i) => lo + (span * i) / 4);
  const every = Math.ceil(terms.length / 12);
  return (
    <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Biểu đồ các số hạng của dãy">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={W - 10} y1={y(t)} y2={y(t)} className="grid-line" />
          <text x={left - 8} y={y(t) + 6} textAnchor="end">
            {plain(t, 2)}
          </text>
        </g>
      ))}
      <line x1={left} x2={W - 10} y1={y(0)} y2={y(0)} className="axis-line" />
      {terms.map((v, i) => (
        <g key={i}>
          <line x1={x(i)} x2={x(i)} y1={y(0)} y2={y(v)} className="stem-line" />
          <circle cx={x(i)} cy={y(v)} r="5">
            <title>{`u${i + 1} = ${plain(v)}`}</title>
          </circle>
          {i % every === 0 && (
            <text x={x(i)} y={H - 8} textAnchor="middle">
              {i + 1}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export function SequenceStudio() {
  const [form, setForm] = useSaved<Form>('sequence', initial);
  const [target, setTarget] = useState('');
  const set = (next: Partial<Form>) => setForm({ ...form, ...next });
  const { kind, count } = form;
  const simple = kind === 'csc' || kind === 'csn';
  const step = kind === 'csc' ? form.d : form.q;
  const expr = kind === 'general' ? form.general : form.next;
  const result = useMemo(
    () => solveSequence({ kind, u1: readNumber(form.u1), step: readNumber(step), expr, count }),
    [kind, form.u1, step, expr, count]
  );
  let running = 0;
  const wanted = readNumber(target);
  const found = simple ? findIndex(kind, readNumber(form.u1), readNumber(step), wanted) : null;
  return (
    <section className="lab studio-scroll">
      <div className="topics" role="group" aria-label="Loại dãy số">
        {kinds.map(([id, label]) => (
          <button key={id} aria-pressed={kind === id} onClick={() => set({ kind: id })}>
            {label}
          </button>
        ))}
      </div>
      <div className="fields card">
        {kind !== 'general' && (
          <label>
            Số hạng đầu u₁
            <input value={form.u1} onChange={(e) => set({ u1: e.target.value })} />
          </label>
        )}
        {kind === 'csc' && (
          <label>
            Công sai d
            <input value={form.d} onChange={(e) => set({ d: e.target.value })} />
          </label>
        )}
        {kind === 'csn' && (
          <label>
            Công bội q
            <input value={form.q} onChange={(e) => set({ q: e.target.value })} />
          </label>
        )}
        {kind === 'general' && (
          <label className="long">
            uₙ =
            <input value={form.general} onChange={(e) => set({ general: e.target.value })} />
          </label>
        )}
        {kind === 'recursive' && (
          <label className="long">
            uₙ₊₁ = (gõ u thay cho uₙ)
            <input value={form.next} onChange={(e) => set({ next: e.target.value })} />
          </label>
        )}
        <label>
          Số lượng: {count}
          <input
            type="range"
            min={2}
            max={30}
            value={count}
            onChange={(e) => set({ count: Number(e.target.value) })}
          />
        </label>
        <label className="long">
          Ví dụ
          <select
            value=""
            onChange={(e) => {
              const item = examples[Number(e.target.value)];
              if (e.target.value && item) set(item[1]);
            }}
          >
            <option value="">Chọn ví dụ có sẵn…</option>
            {examples.map(([label], i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {result.error ? (
        <p className="card warn" role="alert">
          {result.error}
        </p>
      ) : (
        <div className="columns">
          <div>
            <section className="card">
              <div className="heading">
                <h2>Biểu đồ số hạng</h2>
                <b className="badge">{result.trend}</b>
              </div>
              <Chart terms={result.terms} />
              <p className="muted">Nhận xét dựa trên {result.terms.length} số hạng đang hiển thị.</p>
            </section>
            <section className="card scroll-x" tabIndex={0} aria-label="Bảng số hạng">
              <table>
                <thead>
                  <tr>
                    <th scope="col">n</th>
                    <th scope="col">uₙ</th>
                    <th scope="col">Sₙ</th>
                  </tr>
                </thead>
                <tbody>
                  {result.terms.map((v, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{plain(v)}</td>
                      <td>{plain((running += v))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
          <div>
            <StepList
              title="Lời giải từng bước"
              steps={result.steps}
              reset={[kind, form.u1, step, expr].join('|')}
            />
            {simple && (
              <section className="card fields">
                <label className="long">
                  Số này là số hạng thứ mấy?
                  <input
                    value={target}
                    placeholder="Ví dụ 39"
                    onChange={(e) => setTarget(e.target.value)}
                  />
                </label>
                {target.trim() && (
                  <p className="long" role="status">
                    {!Number.isFinite(wanted)
                      ? 'Nhập một số, ví dụ 39 hoặc 1/16.'
                      : found
                        ? `Có. ${target} là số hạng thứ ${found} của dãy.`
                        : `${target} không phải là số hạng của dãy.`}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
