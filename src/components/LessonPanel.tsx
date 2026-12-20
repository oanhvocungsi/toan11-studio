import { GeometryFormulas } from './GeometryFormulas';
import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Library,
  Lightbulb,
  ListChecks,
  NotebookPen,
  PanelRightClose,
  Sparkles,
  X,
} from 'lucide-react';
import { lessons } from '../lessons';
import { EquationScratchpad } from './EquationScratchpad';
import { MathText } from './MathText';
import { OwnSolution } from './OwnSolution';
import type { OwnStep } from '../board';

interface Props {
  number: number;
  text: string;
  change: (text: string) => void;
  build: () => void;
  feedback: string;
  load: (i: number) => void;
  opened: number[];
  open: (v: number[]) => void;
  steps: OwnStep[];
  setSteps: (steps: OwnStep[]) => void;
  close: () => void;
  geometry: boolean;
  drawing: boolean;
  send: (expr: string) => void;
}

export function LessonPanel({
  number,
  text,
  change,
  build,
  feedback,
  load,
  opened,
  open,
  steps,
  setSteps,
  close,
  geometry,
  drawing,
  send,
}: Props) {
  const [note, setNote] = useState(false);
  const [expr, setExpr] = useState('(x^2 - 4)/(x - 2)');
  const dialog = useRef<HTMLDialogElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const lesson = lessons[number];
  const custom = text.trim() !== lesson.problem;
  const all = opened.length === lesson.steps.length;
  const [problemOnBoard, showProblem] = useState(false);
  const notes = drawing ? !problemOnBoard : note || !geometry;
  function insertSymbol(symbol: string) {
    const field = input.current!;
    const a = field.selectionStart,
      b = field.selectionEnd;
    change(text.slice(0, a) + symbol + text.slice(b));
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(a + symbol.length, a + symbol.length);
    });
  }
  useEffect(() => {
    pad.current?.scrollTo(0, 0);
  }, [geometry, number, notes]);
  useEffect(() => {
    if (geometry) setNote(false);
  }, [geometry, number]);
  function switchLesson(i: number) {
    dialog.current?.close();
    load(i);
    if (window.innerWidth < 960) window.scrollTo(0, 0);
  }
  return (
    <aside className="sheet" aria-label="Nội dung buổi học">
      <div className="sheet-tabs">
        {(geometry || drawing) && (
          <button aria-pressed={!notes} onClick={() => (drawing ? showProblem(true) : setNote(false))}>
            <BookOpen />
            {drawing ? 'Đề 3D' : 'Bài giảng'}
          </button>
        )}
        {geometry || drawing ? (
          <button aria-pressed={notes} onClick={() => (drawing ? showProblem(false) : setNote(true))}>
            <NotebookPen />
            Ghi chú
          </button>
        ) : (
          <h2>
            <NotebookPen />
            Ghi chú
          </h2>
        )}
        <span className="grow" />
        <button title="Thu gọn bảng bên" onClick={close}>
          <PanelRightClose />
        </button>
      </div>
      <div ref={pad} className="sheet-body studio-scroll">
        <div hidden={!notes}>
          <EquationScratchpad />
          <form
            className="quick"
            onSubmit={(e) => {
              e.preventDefault();
              if (expr.trim()) send(expr);
            }}
          >
            <h2>Vẽ nhanh đồ thị</h2>
            <input aria-label="Hàm số cần vẽ" value={expr} onChange={(e) => setExpr(e.target.value)} />
            <button className="secondary" disabled={!expr.trim()}>
              Mở trong Đồ thị
              <ChevronRight />
            </button>
          </form>
        </div>
        {!notes && (
          <>
            <div className="question">
              <div className="heading">
                <h2>
                  <FileText />
                  Đề bài
                </h2>
                <button className="link" onClick={() => dialog.current?.showModal()}>
                  <Library />
                  Thư viện bài mẫu
                </button>
              </div>
              <div className="problem">
                <textarea
                  aria-label="Đề bài hình học"
                  ref={input}
                  rows={5}
                  placeholder="Nhập đề hình chóp, lăng trụ đứng hoặc lập phương…"
                  value={text}
                  onChange={(e) => change(e.target.value)}
                />
                {text && (
                  <button
                    className="remove"
                    title="Xóa đề để nhập bài mới"
                    onClick={() => {
                      change('');
                      input.current?.focus();
                    }}
                  >
                    <X />
                  </button>
                )}
              </div>
              <GeometryFormulas insert={insertSymbol} />
              <button className="primary build" disabled={!text.trim()} onClick={build}>
                <Sparkles />
                Dựng hình từ đề
              </button>
              {feedback && (
                <p className="feedback" role="status">
                  {feedback}
                </p>
              )}
            </div>
            {custom ? (
              <>
                <OwnSolution key={text} steps={steps} change={setSteps} opened={opened} open={open} />
              <div className="steps">
                <h2>
                  <Lightbulb />
                  Cách nhập đề
                </h2>
                <p>
                  Ghi rõ khối và tên đỉnh như trong bài mẫu. Có thể thêm trung điểm, chia tỉ lệ, nối đoạn,
                  hình chiếu hoặc thiết diện.
                </p>
                <p>Ví dụ “Cho hình chóp S.ABCD, SA ⊥ đáy. M là trung điểm SC, nối AM.”</p>
                <p>
                  Hình minh họa theo mẫu, không theo số đo nhập tay. Lời giải của đề riêng do bạn soạn ở trên.
                </p>
                <button className="link" onClick={() => switchLesson(number)}>
                  <ChevronLeft /> Quay lại bài mẫu
                </button>
              </div>
              </>
            ) : (
              <>
                <div className="steps">
                  <div className="heading">
                    <h2>
                      <ListChecks />
                      Hướng dẫn giải
                    </h2>
                    <button className="link" onClick={() => open(all ? [] : [0, 1, 2])}>
                      {all ? 'Thu gọn' : 'Mở tất cả'}
                    </button>
                  </div>
                  {lesson.steps.map(([title, body], i) => (
                    <div className="step" key={title}>
                      <button
                        aria-expanded={opened.includes(i)}
                        onClick={() =>
                          open(opened.includes(i) ? opened.filter((n) => n !== i) : [...opened, i])
                        }
                      >
                        <span>{i + 1}</span>
                        {title}
                        <ChevronDown />
                      </button>
                      {opened.includes(i) && <MathText text={body} />}
                    </div>
                  ))}
                </div>
                <div className="tip">
                  <h3>
                    <Lightbulb />
                    Gợi ý
                  </h3>
                  <p>{lesson.hint}</p>
                </div>
              </>
            )}
          </>
        )}
      </div>
      {!notes && (
        <div className="pager">
          <button
            aria-label="Bài trước"
            onClick={() => switchLesson((number + lessons.length - 1) % lessons.length)}
          >
            <ChevronLeft />
          </button>
          <span>
            Bài <strong>{number + 1}</strong> / {lessons.length}
          </span>
          <button aria-label="Bài sau" onClick={() => switchLesson((number + 1) % lessons.length)}>
            <ChevronRight />
          </button>
        </div>
      )}
      <dialog ref={dialog} className="modal" aria-label="Thư viện bài mẫu">
        <div className="heading">
          <h2>
            <Library />
            Thư viện bài mẫu
          </h2>
          <button title="Đóng" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        {lessons.map((entry, i) => (
          <button className="catalog" key={entry.solid} onClick={() => switchLesson(i)}>
            <span>{i + 1}</span>
            {entry.title}
            <ChevronRight />
          </button>
        ))}
      </dialog>
    </aside>
  );
}
