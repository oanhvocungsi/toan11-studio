import { Suspense, lazy, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Box,
  ChartColumn,
  ChartSpline,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Compass,
  Eraser,
  FileStack,
  FolderOpen,
  Fullscreen,
  ListOrdered,
  Moon,
  MousePointer2,
  PanelRightOpen,
  PenLine,
  PencilRuler,
  Presentation,
  ScanLine,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { AnnotationOverlay, type OverlayTool } from './components/AnnotationOverlay';
import { GeometryViewport3D } from './components/GeometryViewport3D';
import { LessonPanel } from './components/LessonPanel';
import { SketchPad2D } from './components/SketchPad2D';
import { Practice } from './components/Practice';
import { ClassTools } from './components/ClassTools';
import { LessonShelf } from './components/LessonShelf';
import { MathText } from './components/MathText';
import type { Board } from './board';
import { readProblem } from './geometry/construction';
import { parseGeometryProblem } from './geometry/problemParser';
import type { BoardTheme } from './geometry/types';
import { lessons } from './lessons';
import { useSaved } from './storage';

const Trig = lazy(() => import('./components/TrigStudio').then((m) => ({ default: m.TrigStudio })));
const Graph = lazy(() =>
  import('./components/LimitGraphStudio').then((m) => ({ default: m.LimitGraphStudio }))
);
const Sequences = lazy(() =>
  import('./components/SequenceStudio').then((m) => ({ default: m.SequenceStudio }))
);
const Stats = lazy(() => import('./components/StatsStudio').then((m) => ({ default: m.StatsStudio })));
const Sheets = lazy(() => import('./components/Worksheet').then((m) => ({ default: m.Worksheet })));
const tabs = [
  ['geo', 'Hình học 3D', 'Hình 3D', Box],
  ['draw', 'Bảng vẽ', 'Bảng vẽ', PencilRuler],
  ['trig', 'Lượng giác', 'Lượng giác', Compass],
  ['graph', 'Đồ thị', 'Đồ thị', ChartSpline],
  ['seq', 'Dãy số', 'Dãy số', ListOrdered],
  ['stats', 'Thống kê', 'Thống kê', ChartColumn],
  ['quiz', 'Luyện tập', 'Luyện tập', ClipboardCheck],
  ['paper', 'Phiếu bài', 'Phiếu bài', FileStack],
] as const;
type Tab = (typeof tabs)[number][0];
function sample(number: number): Board {
  const text = lessons[number].problem;
  const items = parseGeometryProblem(text).constructions;
  if (number === 2)
    items.unshift({
      id: 'mid-q',
      kind: 'point_ratio',
      label: 'Q',
      from: 'A',
      to: 'D',
      color: '#ea721d',
      step: 0,
      ratio: 0.5,
    });
  return { number, text, items };
}

export default function App() {
  const [tab, setTab] = useState<Tab>('geo');
  const [theme, setTheme] = useSaved<BoardTheme>('theme', 'whiteboard');
  const dark = theme === 'chalkboard';
  const [board, setBoard, saved] = useSaved('board', sample(0));
  const [past, setPast] = useState<Board[]>([]);
  const [future, setFuture] = useState<Board[]>([]);
  const [feedback, say] = useState('');
  const [opened, open] = useState<number[]>([]);
  const [panel, toggle] = useState(true);
  const [width, setWidth] = useState<number>();
  const [tool, activate] = useState<OverlayTool>('none');
  const [color, paint] = useState('#e74a64');
  const [clear, erase] = useState(0);
  const [focus, present] = useState(false);
  const [expr, sendExpr] = useState<{ text: string }>();
  const [visited, visit] = useState<Set<Tab>>(new Set(['geo']));
  const [tools, showTools] = useState(false);
  const help = useRef<HTMLDialogElement>(null);
  const shelf = useRef<HTMLDialogElement>(null);
  const workspace = useRef<HTMLElement>(null);
  const shown = panel && !focus && tab !== 'quiz' && tab !== 'paper';
  const lesson = lessons[board.number];
  // Bài mẫu dùng lời giải có sẵn, đề riêng dùng lời giải giáo viên tự soạn.
  const solution: { body: string; focus?: string }[] =
    board.text.trim() === lesson.problem
      ? lesson.steps.map(([title, body, focus]) => ({ body: '**' + title + '.** ' + body, focus }))
      : (board.steps ?? []);
  const current = solution[opened.at(-1) ?? -1];
  function advance(by: 1 | -1) {
    if (by < 0) open(opened.slice(0, -1));
    else {
      const next = solution.findIndex((_, i) => !opened.includes(i));
      if (next >= 0) open([...opened, next]);
    }
  }
  function reset() {
    activate('none');
    open([]);
    say('');
    erase((n) => n + 1);
  }
  function commit(next: Board) {
    setPast([...past.slice(-39), board]);
    setFuture([]);
    setBoard(next);
    open([]);
    say('');
  }
  function load(index: number) {
    reset();
    commit(sample(index));
    if (tab === 'draw') navigate('geo');
  }
  // Hoàn tác nét dựng không được làm mất lời giải vừa gõ cho cùng một đề.
  function keepSteps(next: Board): Board {
    return next.text === board.text ? { ...next, steps: board.steps } : next;
  }
  function undo() {
    if (!past.length) return;
    setFuture([...future, board]);
    setBoard(keepSteps(past[past.length - 1]));
    setPast(past.slice(0, -1));
    reset();
  }
  function redo() {
    if (!future.length) return;
    setPast([...past, board]);
    setBoard(keepSteps(future[future.length - 1]));
    setFuture(future.slice(0, -1));
    reset();
  }
  function build() {
    const match = lessons.findIndex((it) => it.problem === board.text.trim());
    const parsed = readProblem(board.text);
    if (match >= 0) {
      load(match);
      say('Đã dựng hình theo bài mẫu ' + (match + 1) + '.');
    } else if (parsed) {
      reset();
      if (tab === 'draw') navigate('geo');
      commit({
        number: lessons.findIndex((l) => l.solid === parsed.solidId),
        text: board.text,
        items: parsed.constructions,
        steps: board.steps,
      });
      say(
        'Đã nhận diện · ' +
          parsed.detectedSummary.join(' · ') +
          '. Kiểm tra và bổ sung các nét còn thiếu trên bảng.'
      );
    } else {
      say(
        'Chưa nhận diện được khối hoặc các điểm không hợp lệ. Hình cũ được giữ lại. Hãy thử một bài mẫu.'
      );
      return;
    }
    if (innerWidth < 960) window.scrollTo(0, 0);
  }
  function navigate(id: Tab) {
    activate('none');
    visit((prev) => new Set(prev).add(id));
    setTab(id);
    window.scrollTo(0, 0);
  }
  async function show() {
    if (focus) {
      present(false);
      if (document.fullscreenElement) await document.exitFullscreen();
    } else {
      present(true);
      window.scrollTo(0, 0);
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        /* Chế độ tập trung vẫn dùng được khi quyền toàn màn hình bị chặn. */
      }
    }
  }
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    const onFs = () => present(!!document.fullscreenElement);
    const keys = (e: KeyboardEvent) => {
      if (help.current?.open || document.querySelector('dialog[open]') || e.repeat || e.isComposing) return;
      if ((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')) return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (tab === 'geo' && (key === 'z' || key === 'y')) {
          e.preventDefault();
          if (key === 'y' || e.shiftKey) redo();
          else undo();
        }
        return;
      }
      if (e.altKey) return;
      if (key === 'p' || key === 'l') {
        const next = key === 'p' ? 'pen' : 'laser';
        activate(tool === next ? 'none' : next);
      }
      if (tab === 'geo' && focus && (key === 'arrowright' || key === 'arrowleft')) {
        e.preventDefault();
        advance(key === 'arrowright' ? 1 : -1);
      }
      if (key === 't') showTools((v) => !v);
      if (key === 'c') erase((n) => n + 1);
      if (key === 'f') void show();
      if (key === 'escape') {
        activate('none');
        if (focus) void show();
      }
      if (key === '?') help.current?.showModal();
    };
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', keys);
    };
  });
  const ink = <AnnotationOverlay key={tab} tool={tool} penColor={color} clearSignal={clear} />;
  const palette = (
    <div className="palette floatbar">
      <button title="Tương tác (Esc)" aria-pressed={tool === 'none'} onClick={() => activate('none')}>
        <MousePointer2 />
      </button>
      <button
        title="Bút chú thích (P)"
        aria-pressed={tool === 'pen'}
        onClick={() => activate(tool === 'pen' ? 'none' : 'pen')}
      >
        <PenLine />
      </button>
      <button
        title="Laser (L)"
        aria-pressed={tool === 'laser'}
        onClick={() => activate(tool === 'laser' ? 'none' : 'laser')}
      >
        <ScanLine />
      </button>
      <button
        title="Xóa mực chú thích (C)"
        onClick={() => {
          erase((n) => n + 1);
          activate('none');
        }}
      >
        <Eraser />
      </button>
      <i />
      {Object.entries({ '#6547e8': 'Tím', '#e74a64': 'Đỏ', '#089876': 'Xanh ngọc', '#ed8a23': 'Cam' }).map(
        ([hex, name]) => (
          <button
            key={hex}
            className="swatch"
            title={name}
            aria-pressed={hex === color}
            onClick={() => paint(hex)}
            style={{ color: hex }}
          >
            <span />
          </button>
        )
      )}
    </div>
  );
  const panelButton = !shown && !focus && (
    <button title="Mở bảng bên" onClick={() => toggle(true)}>
      <PanelRightOpen />
    </button>
  );
  const fallback = (
    <div className="pending" role="status">
      Đang tải công cụ…
    </div>
  );
  return (
    <div className={'app' + (focus ? ' presenting' : '')}>
      <header className="top">
        <h1>
          <img alt="" src="/mark.svg" width="36" height="36" />
          Toán 11<span>Studio</span>
        </h1>
        <nav aria-label="Công cụ Toán 11">
          {tabs.map(([id, name, short, Icon]) => (
            <button
              key={id}
              aria-current={tab === id ? 'page' : undefined}
              aria-label={name}
              onClick={() => navigate(id)}
            >
              <Icon />
              <span>{name}</span>
              <small>{short}</small>
            </button>
          ))}
        </nav>
        <div className="utilities">
          <button title="Bài của tôi" onClick={() => shelf.current?.showModal()}>
            <FolderOpen />
          </button>
          <button title="Công cụ lớp (T)" aria-pressed={tools} onClick={() => showTools(!tools)}>
            <Timer />
          </button>
          <button title="Hướng dẫn và phím tắt" onClick={() => help.current?.showModal()}>
            <CircleHelp />
          </button>
          <button
            title={dark ? 'Chế độ sáng' : 'Chế độ tối'}
            onClick={() => setTheme(dark ? 'whiteboard' : 'chalkboard')}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <i />
          <button className="primary present" onClick={show} title="Trình chiếu (F)">
            {focus ? <Fullscreen /> : <Presentation />}
            {focus ? 'Thoát' : 'Trình chiếu'}
          </button>
        </div>
      </header>
      <main
        ref={workspace}
        className={'workspace ' + tab + (shown ? ' has-sheet' : '')}
        style={{ '--sheet': width ? width + 'px' : undefined } as CSSProperties}
      >
        <section className="work" aria-label={tabs.find((t) => t[0] === tab)![1]}>
          {visited.has('geo') && (
            <div hidden={tab !== 'geo'} className="surface">
              <GeometryViewport3D
                solidId={lesson.solid}
                items={board.items}
                load={load}
                change={(items) => commit({ ...board, items })}
                undo={past.length ? undo : undefined}
                redo={future.length ? redo : undefined}
                highlight={current?.focus}
                dark={dark}
                color={color}
                annotating={tool !== 'none'}
                deactivate={() => activate('none')}
                palette={
                  tab === 'geo' ? (
                    <>
                      {palette}
                      {ink}
                    </>
                  ) : null
                }
                panelButton={panelButton}
              />
            </div>
          )}
          {tab === 'geo' && focus && (
            <div className="presenter">
              <button title="Bước trước (←)" disabled={!opened.length} onClick={() => advance(-1)}>
                <ChevronLeft />
              </button>
              <div aria-live="polite">
                <MathText text={current?.body ?? board.text} />
              </div>
              <span>
                {opened.length} / {solution.length} bước
              </span>
              <button
                title="Bước tiếp (→)"
                disabled={opened.length >= solution.length}
                onClick={() => advance(1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
          {tab !== 'geo' && (
            <div className="other-tools">
              {palette}
              {tab !== 'quiz' && tab !== 'paper' && panelButton}
            </div>
          )}
          {visited.has('draw') && (
            <div hidden={tab !== 'draw'} className="surface">
              <SketchPad2D
                theme={theme}
                color={color}
                active={tab === 'draw'}
                annotating={tool !== 'none'}
                deactivate={() => activate('none')}
              />
            </div>
          )}
          {visited.has('trig') && (
            <div hidden={tab !== 'trig'} className="surface">
              <Suspense fallback={fallback}>
                <Trig theme={theme} />
              </Suspense>
            </div>
          )}
          {visited.has('graph') && (
            <div hidden={tab !== 'graph'} className="surface">
              <Suspense fallback={fallback}>
                <Graph theme={theme} externalExpr={expr} />
              </Suspense>
            </div>
          )}
          {visited.has('seq') && (
            <div hidden={tab !== 'seq'} className="surface">
              <Suspense fallback={fallback}>
                <Sequences />
              </Suspense>
            </div>
          )}
          {visited.has('stats') && (
            <div hidden={tab !== 'stats'} className="surface">
              <Suspense fallback={fallback}>
                <Stats />
              </Suspense>
            </div>
          )}
          {visited.has('paper') && (
            <div hidden={tab !== 'paper'} className="surface">
              <Suspense fallback={fallback}>
                <Sheets />
              </Suspense>
            </div>
          )}
          {visited.has('quiz') && (
            <div hidden={tab !== 'quiz'} className="surface">
              <Practice />
            </div>
          )}
          {tab !== 'geo' && ink}
        </section>
        {shown && (
          <>
            <div
              className="resize"
              role="separator"
              tabIndex={0}
              aria-label="Thay đổi độ rộng bảng bên"
              aria-orientation="vertical"
              aria-valuenow={Math.round(
                width ?? workspace.current?.querySelector('aside')?.clientWidth ?? 360
              )}
              aria-valuemin={324}
              aria-valuemax={520}
              onKeyDown={(e) => {
                if (['ArrowLeft', 'ArrowRight'].includes(e.key))
                  setWidth(
                    Math.max(324, Math.min(520, (width ?? 360) + (e.key === 'ArrowLeft' ? 16 : -16)))
                  );
              }}
              onDoubleClick={() => setWidth(undefined)}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  setWidth(
                    Math.max(
                      324,
                      Math.min(520, workspace.current!.getBoundingClientRect().right - e.clientX - 28)
                    )
                  );
              }}
            />
            <LessonPanel
              number={board.number}
              text={board.text}
              change={(text) => {
                setBoard({ ...board, text });
                say('');
                open([]);
              }}
              build={build}
              feedback={feedback}
              load={load}
              opened={opened}
              open={open}
              steps={board.steps ?? []}
              setSteps={(steps) => setBoard({ ...board, steps })}
              close={() => toggle(false)}
              geometry={tab === 'geo'}
              drawing={tab === 'draw'}
              send={(text) => {
                sendExpr({ text });
                navigate('graph');
              }}
            />
          </>
        )}
      </main>
      {!saved && <div role="alert">Chưa thể lưu hình trên thiết bị này.</div>}
      <ClassTools open={tools} close={() => showTools(false)} show={() => showTools(true)} />
      <LessonShelf
        dialog={shelf}
        board={board}
        load={(next) => {
          reset();
          commit(next);
          navigate('geo');
        }}
      />
      <dialog className="modal" ref={help} aria-label="Hướng dẫn">
        <div className="heading">
          <h2>Hướng dẫn đứng lớp</h2>
          <button title="Đóng" onClick={() => help.current?.close()}>
            <X />
          </button>
        </div>
        <p>
          Chọn bài mẫu hoặc nhập đề rồi bấm “Dựng hình từ đề”. Bấm từng bước giải để làm nổi bật hình liên
          quan.
        </p>
        <p>
          Kéo hình để xoay, kéo chuột phải để dịch chuyển. Chọn một phép dựng rồi chạm các đỉnh theo thứ tự.
          Chạm một đoạn để đổi màu, chia tỉ lệ hoặc xóa. Cạnh của khối có thể ẩn rồi bật lại trong Tùy chỉnh
          hiển thị.
        </p>
        <p>
          Trên Bảng vẽ, bật Căn ô để bắt điểm vào lưới. Dùng Chọn đoạn để kéo cả hình, sửa riêng một cạnh
          hoặc xoay hình. Chọn Đề 3D để nhập đề và chuyển sang mô hình.
        </p>
        <p>
          Với đề riêng, bấm “Thêm bước giải” dưới đề bài để soạn lời giải, rồi lưu trong “Bài của tôi”. Thẻ
          Phiếu bài tạo câu hỏi trắc nghiệm theo chủ đề, trộn mã đề và in kèm đáp án.
        </p>
        <p>
          Hình dựng, ghi chú, bảng vẽ và kết quả luyện tập lưu trong trình duyệt này. Mực chú thích tạm thời
          chỉ dùng trên màn hình hiện tại.
        </p>
        {Object.entries({
          P: 'Bút chú thích',
          L: 'Đèn laser',
          C: 'Xóa mực chú thích',
          'Ctrl + Z / Y': 'Hoàn tác / Làm lại trên hình 3D và bảng vẽ',
          F: 'Trình chiếu',
          '← / →': 'Lùi / mở bước giải khi trình chiếu hình 3D',
          T: 'Đồng hồ, gọi tên, chia nhóm',
          Esc: 'Thoát công cụ hoặc trình chiếu',
        }).map(([k, v]) => (
          <div key={k} className="heading shortcut">
            <span>{v}</span>
            <kbd>{k}</kbd>
          </div>
        ))}
      </dialog>
    </div>
  );
}
