import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Shuffle, UserRound, X } from 'lucide-react';
import { shuffle } from '../math/worksheet';
import { useSaved } from '../storage';

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const tabs = [
  ['time', 'Đồng hồ'],
  ['call', 'Gọi tên'],
  ['team', 'Chia nhóm'],
] as const;

/** Bảng nổi không chặn màn hình. Đồng hồ vẫn chạy khi đóng bảng hoặc đổi thẻ. */
export function ClassTools({
  open,
  close,
  show,
}: {
  open: boolean;
  close: () => void;
  show: () => void;
}) {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>('time');
  const [total, setTotal] = useState(5 * 60_000);
  const [left, setLeft] = useState(total);
  const [end, setEnd] = useState<number | null>(null);
  const [names, setNames] = useSaved('names', '');
  const [called, setCalled] = useState<string[]>([]);
  const [size, setSize] = useState(4);
  const [teams, setTeams] = useState<string[][]>([]);
  const audio = useRef<AudioContext | null>(null);
  const list = [
    ...new Set(
      names
        .split('\n')
        .map((n) => n.trim())
        .filter(Boolean)
    ),
  ];
  const waiting = list.filter((n) => !called.includes(n));
  const done = left === 0;

  useEffect(() => {
    if (end === null) return;
    const tick = () => {
      const rest = Math.max(0, end - Date.now());
      setLeft(rest);
      if (rest) return;
      setEnd(null);
      const ctx = audio.current;
      if (!ctx) return;
      for (const at of [0, 0.35, 0.7]) {
        const tone = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0.15;
        tone.frequency.value = 880;
        tone.connect(gain).connect(ctx.destination);
        tone.start(ctx.currentTime + at);
        tone.stop(ctx.currentTime + at + 0.2);
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [end]);

  function choose(ms: number) {
    setEnd(null);
    setTotal(ms);
    setLeft(ms);
  }
  function toggle() {
    if (end !== null) {
      setLeft(Math.max(1, end - Date.now()));
      setEnd(null);
      return;
    }
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    } catch {
      /* Máy không phát được tiếng thì đồng hồ vẫn chạy. */
    }
    setEnd(Date.now() + (left || total));
  }
  function call() {
    const pool = waiting.length ? waiting : list;
    const name = pool[Math.floor(Math.random() * pool.length)];
    setCalled(waiting.length ? [...called, name] : [name]);
  }
  function divide() {
    const mixed = shuffle(Math.random, list);
    const groups = Math.ceil(mixed.length / size);
    setTeams(Array.from({ length: groups }, (_, g) => mixed.filter((_, i) => i % groups === g)));
  }

  if (!open)
    return end !== null || done ? (
      <button className={'clock-chip' + (done ? ' over' : '')} onClick={show} title="Mở đồng hồ">
        {done ? 'Hết giờ' : clock(left)}
      </button>
    ) : null;
  return (
    <section className="class-tools" aria-label="Công cụ lớp học">
      <div className="heading">
        <div className="topics" role="group" aria-label="Chọn công cụ">
          {tabs.map(([id, label]) => (
            <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <button title="Đóng công cụ lớp" onClick={close}>
          <X />
        </button>
      </div>
      {tab === 'time' && (
        <>
          <p className={'clock' + (done ? ' over' : '')} role="timer">
            {done ? 'Hết giờ' : clock(left)}
          </p>
          <div className="topics">
            {[1, 3, 5, 10, 15, 45].map((m) => (
              <button key={m} aria-pressed={total === m * 60_000} onClick={() => choose(m * 60_000)}>
                {m} phút
              </button>
            ))}
          </div>
          <div className="pair">
            <button className="primary" onClick={toggle}>
              {end !== null ? <Pause /> : <Play />}
              {end !== null ? 'Tạm dừng' : 'Bắt đầu'}
            </button>
            <button className="secondary" onClick={() => choose(total)}>
              <RotateCcw />
              Đặt lại
            </button>
          </div>
        </>
      )}
      {tab === 'call' && (
        <>
          <p className="picked" aria-live="polite">
            {called.at(-1) ?? (list.length ? 'Sẵn sàng' : 'Chưa có danh sách lớp')}
          </p>
          <div className="pair">
            <button className="primary" disabled={!list.length} onClick={call}>
              <UserRound />
              Gọi ngẫu nhiên
            </button>
            <button className="secondary" disabled={!called.length} onClick={() => setCalled([])}>
              Gọi lại từ đầu
            </button>
          </div>
          <p className="muted">
            Còn {waiting.length}/{list.length} bạn chưa được gọi. Mỗi vòng, mỗi bạn được gọi một lần.
          </p>
        </>
      )}
      {tab === 'team' && (
        <>
          <div className="pair">
            <label>
              Tối đa{' '}
              <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
                {[2, 3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} bạn/nhóm
                  </option>
                ))}
              </select>
            </label>
            <button className="primary" disabled={list.length < 2} onClick={divide}>
              <Shuffle />
              Chia nhóm
            </button>
          </div>
          <ol className="teams">
            {teams.map((t, i) => (
              <li key={i}>
                <b>Nhóm {i + 1}</b> {t.join(', ')}
              </li>
            ))}
          </ol>
        </>
      )}
      {tab !== 'time' && (
        <label className="names">
          Danh sách lớp, mỗi dòng một tên (chỉ lưu trên máy này)
          <textarea rows={4} value={names} onChange={(e) => setNames(e.target.value)} />
        </label>
      )}
    </section>
  );
}
