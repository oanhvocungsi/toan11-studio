import { useMemo } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { makeQuestions, makeVersions, sheetTopics } from '../math/worksheet';
import { useSaved } from '../storage';
import { MathText } from './MathText';

type Options = {
  title: string;
  topics: string[];
  count: number;
  versions: number;
  seed: number;
  answers: 'none' | 'key' | 'full';
};
const letters = 'ABCD';

export function Worksheet() {
  const [o, setO] = useSaved<Options>('worksheet', {
    title: 'Phiếu ôn tập Toán 11',
    topics: ['trig', 'sequence'],
    count: 10,
    versions: 1,
    seed: 1234,
    answers: 'key',
  });
  const set = (next: Partial<Options>) => setO({ ...o, ...next });
  const questions = useMemo(() => makeQuestions(o.topics, o.count, o.seed), [o.topics, o.count, o.seed]);
  const versions = useMemo(
    () => makeVersions(questions, o.versions, o.seed),
    [questions, o.versions, o.seed]
  );
  return (
    <section className="lab studio-scroll">
      <div className="card no-print">
        <div className="heading">
          <h2>Tạo phiếu bài tập</h2>
          <button
            className="link"
            onClick={() => set({ seed: 1 + Math.floor(Math.random() * 999999) })}
            disabled={!o.topics.length}
          >
            <RefreshCw />
            Đổi bộ câu hỏi
          </button>
        </div>
        <div className="topics" role="group" aria-label="Chủ đề">
          {sheetTopics.map((t) => (
            <button
              key={t.id}
              aria-pressed={o.topics.includes(t.id)}
              onClick={() =>
                set({
                  topics: o.topics.includes(t.id)
                    ? o.topics.filter((id) => id !== t.id)
                    : [...o.topics, t.id],
                })
              }
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className="fields">
          <label className="long">
            Tiêu đề
            <input value={o.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <label>
            Số câu: {o.count}
            <input
              type="range"
              min={4}
              max={40}
              value={o.count}
              onChange={(e) => set({ count: Number(e.target.value) })}
            />
          </label>
          <label>
            Số mã đề
            <select value={o.versions} onChange={(e) => set({ versions: Number(e.target.value) })}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Đáp án
            <select
              value={o.answers}
              onChange={(e) => set({ answers: e.target.value as Options['answers'] })}
            >
              <option value="none">Không in đáp án</option>
              <option value="key">Bảng đáp án ở trang cuối</option>
              <option value="full">Đáp án và lời giải</option>
            </select>
          </label>
          <button className="primary" disabled={!questions.length} onClick={() => window.print()}>
            <Printer />
            In hoặc lưu PDF
          </button>
        </div>
        {questions.length > 0 && questions.length < o.count && (
          <p className="warn">
            Chủ đề đã chọn chỉ tạo được {questions.length} câu khác nhau. Chọn thêm chủ đề để đủ số câu.
          </p>
        )}
      </div>
      {!questions.length && <p className="card warn no-print">Chọn ít nhất một chủ đề để tạo câu hỏi.</p>}
      {questions.length > 0 && (
        <div className="papers">
          {versions.map((v) => (
            <article className="paper-page" key={v.code} aria-label={'Mã đề ' + v.code}>
              <header>
                <div>
                  <h2>{o.title}</h2>
                  <span className="who">Họ và tên:</span>
                  <span className="who short">Lớp:</span>
                </div>
                <b>Mã đề {v.code}</b>
              </header>
              <ol>
                {v.questions.map((q) => (
                  <li key={q.stem}>
                    <MathText text={q.stem} />
                    <div className="answers">
                      {q.options.map((a, i) => (
                        <div key={a}>
                          <b>{letters[i]}.</b>
                          <MathText text={a} />
                        </div>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            </article>
          ))}
          {o.answers !== 'none' && (
            <article className="paper-page" aria-label="Đáp án">
              <header>
                <h2>Đáp án · {o.title}</h2>
              </header>
              <div className="scroll-x" tabIndex={0} aria-label="Bảng đáp án">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Câu</th>
                      {versions.map((v) => (
                        <th scope="col" key={v.code}>
                          Mã {v.code}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {questions.map((_, i) => (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        {versions.map((v) => (
                          <td key={v.code}>{letters[v.questions[i].correct]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {o.answers === 'full' && (
                <>
                  <h3>Lời giải theo mã đề 101</h3>
                  <ol>
                    {questions.map((q) => (
                      <li key={q.stem}>
                        <MathText text={`**${letters[q.correct]}.** ${q.why}`} />
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </article>
          )}
        </div>
      )}
    </section>
  );
}
