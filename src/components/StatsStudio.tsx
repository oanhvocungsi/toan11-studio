import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { checkGroups, groupRaw, solveGrouped, type Group } from '../math/grouped';
import { plain, readNumber } from '../math/numbers';
import { useSaved } from '../storage';
import { StepList } from './StepList';

type Row = { from: string; to: string; count: string };
const cell = (v: number) => String(Number(v.toFixed(8))).replace('.', ',');
const row = (from: number, to: number, count: number): Row => ({
  from: cell(from),
  to: cell(to),
  count: String(count),
});
const initial = [5, 9, 12, 10, 6].map((c, i) => row(20 * i, 20 * i + 20, c));
const names = { from: 'Đầu mút trái', to: 'Đầu mút phải', count: 'Tần số' };
type Mark = [label: string, value: number, color: string];

function Histogram({ groups, marks }: { groups: Group[]; marks: Mark[] }) {
  const W = 640,
    H = 300,
    left = 44,
    base = H - 34,
    top = 88;
  const lo = groups[0].from,
    hi = groups[groups.length - 1].to;
  const max = Math.max(...groups.map((g) => g.count));
  const x = (v: number) => left + ((v - lo) / (hi - lo)) * (W - left - 30);
  const y = (c: number) => base - (c / max) * (base - top);
  return (
    <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Biểu đồ tần số ghép nhóm">
      <line x1={left} x2={W - 10} y1={base} y2={base} className="axis-line" />
      {groups.map((g, i) => (
        <g key={i}>
          <rect x={x(g.from)} width={x(g.to) - x(g.from)} y={y(g.count)} height={base - y(g.count)} />
          <text x={(x(g.from) + x(g.to)) / 2} y={Math.min(base - 6, y(g.count) + 21)} textAnchor="middle">
            {g.count}
          </text>
          <text x={x(g.from)} y={H - 12} textAnchor="middle">
            {plain(g.from, 2)}
          </text>
        </g>
      ))}
      <text x={x(hi)} y={H - 12} textAnchor="middle">
        {plain(hi, 2)}
      </text>
      {marks.map(([label, v, color], i) => {
        const flip = x(v) > W - 190;
        return (
          <g key={label + i} style={{ color }}>
            <line x1={x(v)} x2={x(v)} y1={6 + i * 20} y2={base} className="mark" />
            <text
              x={x(v) + (flip ? -5 : 5)}
              y={20 + i * 20}
              textAnchor={flip ? 'end' : 'start'}
              className="mark-text"
            >
              {label} {plain(v, 2)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function StatsStudio() {
  const [rows, setRows] = useSaved<Row[]>('grouped', initial);
  const [raw, setRaw] = useState('');
  const [start, setStart] = useState('0');
  const [width, setWidth] = useState('10');
  const [problem, warn] = useState('');
  const [hidden, hide] = useState(true);
  const groups = useMemo(
    () =>
      rows.map((r) => ({ from: readNumber(r.from), to: readNumber(r.to), count: readNumber(r.count) })),
    [rows]
  );
  const error = checkGroups(groups);
  const result = useMemo(() => (error ? null : solveGrouped(groups)), [groups, error]);
  function edit(i: number, key: keyof Row, value: string) {
    setRows(
      rows.map((r, k) => {
        if (k === i) return { ...r, [key]: value };
        // Giữ các nhóm nối tiếp nhau khi sửa đầu mút phải.
        if (key === 'to' && k === i + 1 && r.from === rows[i].to) return { ...r, from: value };
        return r;
      })
    );
  }
  function add() {
    const last = groups[groups.length - 1];
    const ok = Number.isFinite(last.to) && last.to > last.from;
    setRows([...rows, ok ? row(last.to, 2 * last.to - last.from, 1) : { from: '', to: '', count: '1' }]);
  }
  function build() {
    const made = groupRaw(raw, readNumber(start), readNumber(width));
    if (typeof made === 'string') {
      warn(made);
      return;
    }
    warn('');
    setRows(made.map((g) => row(g.from, g.to, g.count)));
  }
  const marks: Mark[] = result
    ? [
        ['Trung bình', result.mean, 'var(--accent)'],
        ['Trung vị', result.median, 'var(--chalk-mint)'],
        ...result.modes.slice(0, 2).map((m): Mark => ['Mốt', m, 'var(--chalk-coral)']),
      ]
    : [];
  return (
    <section className="lab studio-scroll">
      <div className="columns">
        <div>
          <section className="card">
            <div className="heading">
              <h2>Bảng tần số ghép nhóm</h2>
              <button className="link" onClick={add} disabled={rows.length >= 15}>
                <Plus />
                Thêm nhóm
              </button>
            </div>
            <div className="scroll-x">
              <table className="editable">
                <thead>
                  <tr>
                    <th scope="col">Từ</th>
                    <th scope="col">Đến dưới</th>
                    <th scope="col">Tần số</th>
                    <th scope="col">Tích lũy</th>
                    <th scope="col">
                      <span className="sr-only">Xóa</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      {(['from', 'to', 'count'] as const).map((key) => (
                        <td key={key}>
                          <input
                            inputMode="decimal"
                            aria-label={`${names[key]} nhóm ${i + 1}`}
                            value={r[key]}
                            onChange={(e) => edit(i, key, e.target.value)}
                          />
                        </td>
                      ))}
                      <td>{result?.cumulative[i] ?? '—'}</td>
                      <td>
                        <button
                          title={`Xóa nhóm ${i + 1}`}
                          disabled={rows.length <= 2}
                          onClick={() => setRows(rows.filter((_, k) => k !== i))}
                        >
                          <Trash2 />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {error && (
              <p className="warn" role="alert">
                {error}
              </p>
            )}
          </section>
          <details className="card">
            <summary>Ghép nhóm từ số liệu thô</summary>
            <div className="fields">
              <label className="long">
                Dán số liệu (điểm, chiều cao, thời gian…)
                <textarea
                  rows={3}
                  value={raw}
                  placeholder="7,5 8 6 9,25 5 7 …"
                  onChange={(e) => setRaw(e.target.value)}
                />
              </label>
              <label>
                Bắt đầu từ
                <input value={start} onChange={(e) => setStart(e.target.value)} />
              </label>
              <label>
                Độ dài nhóm
                <input value={width} onChange={(e) => setWidth(e.target.value)} />
              </label>
              <button className="secondary" onClick={build}>
                Ghép nhóm
              </button>
              {problem && (
                <p className="long warn" role="alert">
                  {problem}
                </p>
              )}
            </div>
          </details>
        </div>
        {result && (
          <div>
            <section className="card">
              <div className="heading">
                <h2>Biểu đồ · cỡ mẫu {result.n}</h2>
                <button className="link" onClick={() => hide(!hidden)}>
                  {hidden ? 'Hiện số đặc trưng' : 'Ẩn số đặc trưng'}
                </button>
              </div>
              <Histogram groups={groups} marks={hidden ? [] : marks} />
              {!hidden && (
                <dl className="facts">
                  {[
                    ['Trung bình', plain(result.mean, 2)],
                    ['Q₁', plain(result.q1, 2)],
                    ['Trung vị', plain(result.median, 2)],
                    ['Q₃', plain(result.q3, 2)],
                    ['Mốt', result.modes.map((m) => plain(m, 2)).join('; ') || '—'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
            <StepList title="Lời giải từng bước" steps={result.steps} reset={JSON.stringify(rows)} />
          </div>
        )}
      </div>
    </section>
  );
}
