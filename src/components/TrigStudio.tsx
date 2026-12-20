import React, { useMemo, useState } from 'react';
import { Compass } from 'lucide-react';
import type { BoardTheme } from '../geometry/types';
import { getExactTrigDisplay, solveBasicTrigEquation } from '../math/trigAndLimits';
import { MathText } from './MathText';

interface TrigStudioProps {
  theme: BoardTheme;
}

const QUICK_ANGLES = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];
const BUTTON_ANGLES = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360];

function parseRadianInputToDeg(raw: string): number | null {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/−/g, '-')
    .replace(/pi/g, 'π');
  if (!s) return null;
  if (s === '0') return 0;

  // Dạng hệ số * π / mẫu: vd π/4, -3π/4, 2π, 5π/6
  const m = s.match(/^([+-]?)(\d*(?:\.\d+)?)π(?:\/(\d+(?:\.\d+)?))?$/);
  if (m) {
    const sign = m[1] === '-' ? -1 : 1;
    const num = m[2] === '' ? 1 : Number(m[2]);
    const den = m[3] ? Number(m[3]) : 1;
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
    const deg = sign * (num / den) * 180;
    return ((Math.round(deg) % 360) + 360) % 360;
  }

  // Số thực radian thuần túy
  if (/^[+-]?\d+(?:\.\d+)?$/.test(s)) {
    const deg = (Number(s) * 180) / Math.PI;
    return ((Math.round(deg) % 360) + 360) % 360;
  }
  return null;
}

export const TrigStudio: React.FC<TrigStudioProps> = ({ theme }) => {
  const [angleDeg, setAngleDeg] = useState<number>(60);
  const [radText, setRadText] = useState<string>('π/3');
  const [radError, setRadError] = useState<boolean>(false);
  const [eqMode, setEqMode] = useState<'none' | 'sin' | 'cos' | 'tan' | 'cot'>('none');
  const [eqVal, setEqVal] = useState<number>(0.5);
  const [waveFunc, setWaveFunc] = useState<'sin' | 'cos' | 'tan'>('sin');
  const [amp, setAmp] = useState<number>(1);
  const [omega, setOmega] = useState<number>(1);

  const trig = useMemo(() => getExactTrigDisplay(angleDeg), [angleDeg]);
  const eqSol = useMemo(
    () => (eqMode === 'none' ? null : solveBasicTrigEquation(eqMode, eqVal)),
    [eqMode, eqVal]
  );

  function selectDegree(deg: number) {
    setAngleDeg(deg);
    setRadText(getExactTrigDisplay(deg).radLabel);
    setRadError(false);
  }

  const isDark = theme === 'chalkboard';
  const vb = 440;
  const cx = vb / 2;
  const cy = vb / 2;
  const R = 122;

  const rad = (angleDeg * Math.PI) / 180;
  const px = cx + R * Math.cos(rad);
  const py = cy - R * Math.sin(rad);

  // Giao điểm trên trục tan (x = cx + R) và trục cot (y = cy - R)
  const tanY = trig.tanVal !== null && Math.abs(trig.tanVal) < 2.2 ? cy - R * trig.tanVal : null;
  const cotX = trig.cotVal !== null && Math.abs(trig.cotVal) < 2.2 ? cx + R * trig.cotVal : null;

  // Xây đường cong đồ thị sóng y = A*f(ωx)
  const wavePath = useMemo(() => {
    const w = 360;
    const h = 150;
    const midY = h / 2;
    const scaleY = 34;
    const segments: string[] = [];
    let current = '';

    for (let i = 0; i <= 180; i++) {
      const t = (i / 180) * 4 * Math.PI - 2 * Math.PI; // [-2π, 2π]
      let y = 0;
      if (waveFunc === 'sin') y = amp * Math.sin(omega * t);
      else if (waveFunc === 'cos') y = amp * Math.cos(omega * t);
      else y = amp * Math.tan(omega * t);

      if (!Number.isFinite(y) || Math.abs(y) > 3.2) {
        if (current) {
          segments.push(current);
          current = '';
        }
        continue;
      }

      const sx = (i / 180) * w;
      const sy = midY - y * scaleY;
      current += current ? ` L ${sx.toFixed(1)} ${sy.toFixed(1)}` : `M ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    }
    if (current) segments.push(current);
    return segments;
  }, [waveFunc, amp, omega]);

  function handleCirclePointer(e: React.PointerEvent<SVGSVGElement>) {
    if (e.buttons !== 1 && e.type === 'pointermove') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * vb - cx;
    const y = cy - ((e.clientY - rect.top) / rect.height) * vb;
    let deg = Math.round((Math.atan2(y, x) * 180) / Math.PI);
    if (deg < 0) deg += 360;
    // Bắt dính góc đặc biệt trong biên độ ±3°
    for (const special of QUICK_ANGLES) {
      if (Math.abs(deg - special) <= 3) {
        deg = special;
        break;
      }
    }
    selectDegree(deg);
  }

  return (
    <section className="trig-studio studio-scroll flex h-full flex-col overflow-y-auto bg-[var(--bg-canvas)] p-4 gap-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Đường tròn lượng giác tương tác */}
        <div className="xl:col-span-7 flex flex-col items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="mb-2 flex w-full items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
              <Compass className="h-4 w-4 text-[var(--accent)]" />
              Đường tròn lượng giác
            </h2>
            <span className="rounded bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--accent)]">
              α = {angleDeg}° = {trig.radLabel}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${vb} ${vb}`}
            className="w-full max-w-[440px] select-none cursor-pointer touch-none"
            onPointerDown={handleCirclePointer}
            onPointerMove={handleCirclePointer}
          >
            {/* Lưới & Trục cos (ngang), sin (dọc) */}
            <line
              x1="34"
              y1={cy}
              x2={vb - 34}
              y2={cy}
              stroke={isDark ? '#475569' : '#94a3b8'}
              strokeWidth="1.4"
            />
            <line
              x1={cx}
              y1={vb - 34}
              x2={cx}
              y2="34"
              stroke={isDark ? '#475569' : '#94a3b8'}
              strokeWidth="1.4"
            />
            <text x={vb - 30} y={cy - 7} fill="#38bdf8" fontSize="11.5" fontWeight="700">
              cos
            </text>
            <text x={cx + 7} y="27" fill="#fb7185" fontSize="11.5" fontWeight="700">
              sin
            </text>

            {/* Trục tan (x = 1) và trục cot (y = 1) */}
            <line
              x1={cx + R}
              y1="42"
              x2={cx + R}
              y2={vb - 42}
              stroke="#34d399"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.55"
            />
            <text x={cx + R + 5} y="48" fill="#34d399" fontSize="10.5" fontWeight="700">
              tan
            </text>

            <line
              x1="42"
              y1={cy - R}
              x2={vb - 42}
              y2={cy - R}
              stroke="#facc15"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.55"
            />
            <text x="46" y={cy - R - 6} fill="#facc15" fontSize="10.5" fontWeight="700">
              cot
            </text>

            {/* Vạch chia & nhãn song song Độ + số phần π ngay trên đường tròn */}
            {QUICK_ANGLES.map((deg) => {
              const a = (deg * Math.PI) / 180;
              const isAxis = deg % 90 === 0;
              const isCurrent = ((angleDeg % 360) + 360) % 360 === deg;
              const tx1 = cx + (R - 4) * Math.cos(a);
              const ty1 = cy - (R - 4) * Math.sin(a);
              const tx2 = cx + (R + 4) * Math.cos(a);
              const ty2 = cy - (R + 4) * Math.sin(a);
              const labelDist = isAxis ? R + 28 : R + 26;
              const lx = cx + labelDist * Math.cos(a) + (deg === 90 ? -18 : deg === 270 ? -16 : deg === 0 ? 6 : deg === 180 ? -6 : 0);
              const ly = cy - labelDist * Math.sin(a) + (deg === 0 ? 18 : deg === 180 ? 18 : deg === 90 ? 6 : deg === 270 ? 2 : 0);
              const radStr = getExactTrigDisplay(deg).radLabel;
              return (
                <g
                  key={`tick-${deg}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    selectDegree(deg);
                  }}
                  className="cursor-pointer"
                >
                  <line
                    x1={tx1}
                    y1={ty1}
                    x2={tx2}
                    y2={ty2}
                    stroke={isCurrent ? '#f43f5e' : isDark ? '#94a3b8' : '#64748b'}
                    strokeWidth={isCurrent ? 2.4 : 1.3}
                  />
                  <circle cx={cx + R * Math.cos(a)} cy={cy - R * Math.sin(a)} r={isCurrent ? 4 : 2} fill={isCurrent ? '#f43f5e' : isDark ? '#94a3b8' : '#64748b'} />
                  <text
                    x={lx}
                    y={ly - 4}
                    textAnchor="middle"
                    fontSize={isCurrent ? '10.5' : '9.5'}
                    fontWeight={isCurrent ? '800' : '600'}
                    fill={isCurrent ? '#f43f5e' : isDark ? '#e2e8f0' : '#0f172a'}
                  >
                    {deg}°
                  </text>
                  <text
                    x={lx}
                    y={ly + 7}
                    textAnchor="middle"
                    fontSize={isCurrent ? '10' : '9'}
                    fontWeight={isCurrent ? '700' : '600'}
                    fill={isCurrent ? '#0284c7' : isDark ? '#38bdf8' : '#2563eb'}
                  >
                    {radStr}
                  </text>
                </g>
              );
            })}

            {/* Đường tròn đơn vị */}
            <circle
              cx={cx}
              cy={cy}
              r={R}
              fill="none"
              stroke={isDark ? '#e2e8f0' : '#0f172a'}
              strokeWidth="2"
            />

            {/* Đường chiếu của phương trình lượng giác nếu đang bật */}
            {eqSol && eqSol.valid && (
              <>
                {eqMode === 'sin' && (
                  <line
                    x1="28"
                    y1={cy - R * eqVal}
                    x2="352"
                    y2={cy - R * eqVal}
                    stroke="#f43f5e"
                    strokeWidth="1.8"
                    strokeDasharray="6 4"
                  />
                )}
                {eqMode === 'cos' && (
                  <line
                    x1={cx + R * eqVal}
                    y1="28"
                    x2={cx + R * eqVal}
                    y2="352"
                    stroke="#38bdf8"
                    strokeWidth="1.8"
                    strokeDasharray="6 4"
                  />
                )}
                {eqSol.anglesRad.map((a, idx) => {
                  const rx = cx + R * Math.cos(a);
                  const ry = cy - R * Math.sin(a);
                  return (
                    <g key={`root-${idx}`}>
                      <line
                        x1={cx}
                        y1={cy}
                        x2={rx}
                        y2={ry}
                        stroke="#facc15"
                        strokeWidth="1.6"
                        strokeDasharray="3 3"
                      />
                      <circle cx={rx} cy={ry} r="7" fill="#facc15" stroke="#0f172a" strokeWidth="2" />
                    </g>
                  );
                })}
              </>
            )}

            {/* Đường chiếu sin (đỏ) và cos (xanh dương) của góc hiện tại */}
            <line x1={px} y1={py} x2={px} y2={cy} stroke="#fb7185" strokeWidth="2" strokeDasharray="5 4" />
            <line x1={px} y1={py} x2={cx} y2={py} stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 4" />
            <line x1={cx} y1={cy} x2={px} y2={cy} stroke="#38bdf8" strokeWidth="3.5" />
            <line x1={cx} y1={cy} x2={cx} y2={py} stroke="#fb7185" strokeWidth="3.5" />

            {/* Kéo dài cắt trục tan & cot */}
            {tanY !== null && (
              <>
                <line
                  x1={cx}
                  y1={cy}
                  x2={cx + R}
                  y2={tanY}
                  stroke="#34d399"
                  strokeWidth="1.4"
                  opacity="0.8"
                />
                <circle cx={cx + R} cy={tanY} r="4.5" fill="#34d399" />
              </>
            )}
            {cotX !== null && (
              <>
                <line
                  x1={cx}
                  y1={cy}
                  x2={cotX}
                  y2={cy - R}
                  stroke="#facc15"
                  strokeWidth="1.4"
                  opacity="0.8"
                />
                <circle cx={cotX} cy={cy - R} r="4.5" fill="#facc15" />
              </>
            )}

            {/* Bán kính OM & điểm M */}
            <line
              x1={cx}
              y1={cy}
              x2={px}
              y2={py}
              stroke={isDark ? '#ffffff' : '#0f172a'}
              strokeWidth="2.4"
            />
            <circle cx={px} cy={py} r="7" fill="#f43f5e" stroke="#ffffff" strokeWidth="2" />
            <text
              x={px + (px >= cx ? 10 : -22)}
              y={py + (py <= cy ? -8 : 16)}
              fill={isDark ? '#ffffff' : '#0f172a'}
              fontSize="13"
              fontWeight="700"
            >
              M
            </text>
          </svg>

          {/* Ô quy đổi trực tiếp Độ ↔ Radian (π) + Thanh trượt + Nút góc đặc biệt */}
          <div className="w-full space-y-2.5 mt-2">
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[var(--text-secondary)]">Góc theo độ (°)</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={-720}
                    max={720}
                    value={angleDeg}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) {
                        selectDegree(v);
                      }
                    }}
                    className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-mono text-sm font-bold text-[var(--text-primary)]"
                  />
                  <span className="font-bold text-[var(--text-secondary)]">°</span>
                </div>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-[var(--text-secondary)]">Theo π (vd: pi/4, 3π/4)</span>
                <input
                  type="text"
                  value={radText}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setRadText(raw);
                    const parsed = parseRadianInputToDeg(raw);
                    if (parsed !== null) {
                      setAngleDeg(parsed);
                      setRadError(false);
                    } else {
                      setRadError(raw.trim() !== '');
                    }
                  }}
                  placeholder="vd: pi/4"
                  className={`w-full rounded-md border bg-[var(--bg-panel)] px-2.5 py-1 font-mono text-sm font-bold text-[var(--text-primary)] ${
                    radError ? 'border-rose-500' : 'border-[var(--border-subtle)]'
                  }`}
                />
              </label>
            </div>

            <input
              type="range"
              min={0}
              aria-label="Góc α"
              max={360}
              step={1}
              value={Math.max(0, Math.min(360, ((angleDeg % 360) + 360) % 360 === 0 && angleDeg === 360 ? 360 : ((angleDeg % 360) + 360) % 360))}
              onChange={(e) => selectDegree(Number(e.target.value))}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
            <div className="flex flex-wrap gap-1 justify-center">
              {BUTTON_ANGLES.map((g) => {
                const radLbl = g === 360 ? '2π' : getExactTrigDisplay(g).radLabel;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => selectDegree(g)}
                    className={`flex flex-col items-center leading-tight rounded-md px-2 py-1 font-mono text-[10px] cursor-pointer ${
                      angleDeg === g
                        ? 'bg-[var(--accent)] text-white font-bold'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span>{g}°</span>
                    <span className={angleDeg === g ? 'opacity-90' : 'text-sky-600 font-semibold'}>
                      {radLbl}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Cột phải: Giá trị chuẩn + Giải phương trình lượng giác + Đồ thị sóng */}
        <div className="xl:col-span-5 flex flex-col gap-3">
          {/* 4 giá trị sin / cos / tan / cot */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-rose-500/35 bg-[var(--bg-panel)] p-3">
              <div className="text-xs font-semibold text-rose-400">sin(α)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                {trig.sinText}
              </div>
            </div>
            <div className="rounded-xl border border-sky-500/35 bg-[var(--bg-panel)] p-3">
              <div className="text-xs font-semibold text-sky-400">cos(α)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                {trig.cosText}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-500/35 bg-[var(--bg-panel)] p-3">
              <div className="text-xs font-semibold text-emerald-400">tan(α)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                {trig.tanText}
              </div>
            </div>
            <div className="rounded-xl border border-amber-500/35 bg-[var(--bg-panel)] p-3">
              <div className="text-xs font-semibold text-amber-400">cot(α)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                {trig.cotText}
              </div>
            </div>
          </div>

          {/* Minh họa phương trình lượng giác cơ bản */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--chalk-yellow)]">
                Nghiệm phương trình
              </h3>
              {eqMode !== 'none' && (
                <button
                  type="button"
                  onClick={() => setEqMode('none')}
                  className="text-[11px] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                >
                  Tắt
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['sin', 'cos', 'tan', 'cot'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setEqMode(k);
                    if (Math.abs(eqVal) > 1.2) setEqVal(0.5);
                  }}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold cursor-pointer ${
                    eqMode === k
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  {k}(x) = m
                </button>
              ))}
            </div>

            {eqMode !== 'none' && eqSol && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">m = {Number(eqVal.toFixed(4))}</span>
                  <div className="flex gap-1">
                    {[
                      { l: '-1', v: -1 },
                      { l: '-1/2', v: -0.5 },
                      { l: '0', v: 0 },
                      { l: '1/2', v: 0.5 },
                      { l: '√2/2', v: Math.SQRT1_2 },
                      { l: '√3/2', v: Math.sqrt(3) / 2 },
                      { l: '1', v: 1 },
                    ].map((preset) => (
                      <button
                        key={preset.l}
                        type="button"
                        onClick={() => setEqVal(preset.v)}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[11px] hover:border-[var(--accent)] cursor-pointer"
                      >
                        {preset.l}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  aria-label="Giá trị m"
                  min={eqMode === 'sin' || eqMode === 'cos' ? -1.2 : -2}
                  max={eqMode === 'sin' || eqMode === 'cos' ? 1.2 : 2}
                  step={0.05}
                  value={eqVal}
                  onChange={(e) => setEqVal(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="rounded-lg bg-[var(--bg-elevated)] px-3 py-2 text-sm">
                  <MathText text={'$' + eqSol.formulaLatex + '$' + (eqSol.valid ? ' (k ∈ ℤ)' : '')} />
                </div>
              </div>
            )}
          </div>

          {/* Đồ thị sóng y = A*f(ωx) */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-[var(--accent)]">
                Đồ thị <span className="font-mono normal-case">y = A · {waveFunc}(ωx)</span>
              </h3>
              <div className="flex gap-1">
                {(['sin', 'cos', 'tan'] as const).map((fn) => (
                  <button
                    key={fn}
                    type="button"
                    onClick={() => setWaveFunc(fn)}
                    className={`rounded px-2 py-0.5 font-mono text-xs cursor-pointer ${
                      waveFunc === fn
                        ? 'bg-[var(--accent)] text-slate-950 font-bold'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fn}
                  </button>
                ))}
              </div>
            </div>

            <svg
              viewBox="0 0 360 150"
              className="w-full rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <line
                x1="0"
                y1="75"
                x2="360"
                y2="75"
                stroke={isDark ? '#475569' : '#94a3b8'}
                strokeWidth="1"
              />
              <line
                x1="180"
                y1="0"
                x2="180"
                y2="150"
                stroke={isDark ? '#475569' : '#94a3b8'}
                strokeWidth="1"
              />
              {wavePath.map((d, i) => (
                <path key={i} d={d} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
              ))}
            </svg>

            <div className="grid grid-cols-2 gap-3 text-xs text-[var(--text-secondary)]">
              <label className="flex flex-col gap-1">
                <span>Hệ số A = {amp.toFixed(1)}</span>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={amp}
                  onChange={(e) => setAmp(parseFloat(e.target.value))}
                  className="accent-[var(--accent)] cursor-pointer"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span>Hệ số ω = {omega.toFixed(1)}</span>
                <input
                  type="range"
                  min={0.5}
                  max={3}
                  step={0.5}
                  value={omega}
                  onChange={(e) => setOmega(parseFloat(e.target.value))}
                  className="accent-[var(--accent)] cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
