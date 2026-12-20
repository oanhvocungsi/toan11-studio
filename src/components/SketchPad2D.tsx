import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  Circle,
  Box,
  Rotate3D,
  Minus,
  Plus,
  ScanEye,
  Maximize2,
  Grid2X2,
  Sparkles,
  Trash2,
  Triangle,
  Undo2,
  Square,
  Download,
  Redo2,
  Magnet,
  Pencil,
  MousePointer2,
  RotateCw,
  CircleDot,
  Slash,
  Divide,
  Axis3D,
  Waypoints,
  Focus,
  Tags,
} from 'lucide-react';
import { download, useSaved } from '../storage';
import type { BoardTheme } from '../geometry/types';
import { recognizeAndBeautifyStroke, type Pt2D as Point } from '../math/sketchRecognizer';
import {
  align,
  centerOf,
  dist,
  editPart,
  atDepth,
  zOf,
  verticesOf,
  xyz,
  interpolate,
  nearest,
  projection,
  roundGrid,
  rememberNames,
  sketchScene,
  STEP,
  transform,
  type Shape,
  type Part,
} from '../geometry/sketch';
import { areSkew } from '../geometry/intersections';
import {
  camera,
  framing,
  front,
  oblique,
  onPlane,
  shiftDepth,
  skewExample,
  type View,
} from '../geometry/sketchView';
import { renderSketch, type RenderOptions } from '../geometry/renderSketch';
import { RatioPicker, SegmentActions } from './SegmentActions';
import { SpatialBoard3D } from './SpatialBoard3D';

const modes = [
  ['draw', 'Vẽ tay', Pencil, 'Vẽ một nét hoặc hình khép kín'],
  ['select', 'Chọn đoạn', MousePointer2, 'Chạm nét để sửa, kéo để di chuyển hình'],
  ['rotate', 'Xoay hình', RotateCw, 'Kéo quanh tâm để xoay hình hoặc cả bảng'],
  ['point', 'Đặt điểm', CircleDot, 'Chạm vào ô lưới để thêm điểm'],
  ['midpoint', 'Trung điểm', Divide, 'Chọn đoạn hoặc hai đầu mút'],
  ['ratio', 'Chia tỉ lệ', Waypoints, 'Chọn đoạn hoặc hai đầu mút theo thứ tự'],
  ['line', 'Nối đoạn', Slash, 'Chọn hai điểm hoặc kéo từ đầu đến cuối'],
  ['perp', 'Hạ ⊥ đường', Axis3D, 'Chọn điểm rồi chạm đường hoặc hai đầu mút'],
] as const;
type Mode = (typeof modes)[number][0] | 'orbit';
type Gesture = {
  id: number;
  view?: View;
  start: Point;
  part?: Part;
  center: Point;
  shapeId?: string;
  path: Point[];
  moved: boolean;
};
interface Props {
  theme: BoardTheme;
  color: string;
  active: boolean;
  annotating: boolean;
  deactivate: () => void;
}

export function SketchPad2D({ theme, color, active, annotating, deactivate }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [shapes, setShapes, saved] = useSaved<Shape[]>('sketch', []);
  const [past, setPast] = useState<Shape[][]>([]);
  const [future, setFuture] = useState<Shape[][]>([]);
  const [mode, setMode] = useState<Mode>('draw');
  const [studio3D, setStudio3D] = useState(false);
  const [import3DTrigger, setImport3DTrigger] = useState(0);
  const [view, setView] = useState<View>();
  const [plane, setPlane] = useState(0);
  const level = view ? plane : 0;
  const [smart, setSmart] = useState(true);
  const [grid, setGrid] = useState(true);
  const [magnet, setMagnet] = useSaved('snap', true);
  const [axes, setAxes] = useState(false);
  const [labels, setLabels] = useState(true);
  const [dashed, setDashed] = useState(false);
  const [ratio, setRatio] = useState(1 / 3);
  const [selected, select] = useState<string>();
  const [picked, pick] = useState<Point[]>([]);
  const [preview, show] = useState<Shape[]>();
  const [stroke, trace] = useState<Point[]>([]);
  const [target, setTarget] = useState<Point>();
  const [message, say] = useState('');
  const scene = useMemo(() => sketchScene(preview ?? shapes), [preview, shapes]);
  const { parts, points } = scene;
  const part = parts.find((p) => p.key === selected);
  function lens() {
    const el = canvasRef.current;
    return camera(view, el?.clientWidth ?? 0, el?.clientHeight ?? 0, level);
  }
  const below = part?.ends?.some((p) => lens().project(p).y < 85);
  const crossings = points.filter((p) => p.type === 'cross');
  const edgeOnHint = 'Mặt vẽ đang nhìn nghiêng sát cạnh. Đổi góc để đặt điểm.';
  const levelLabel = (p: Point) => Number((zOf(p) / STEP).toFixed(2));
  const selectedLevels = part
    ? [...new Set((part.ends ?? verticesOf(part.shape).slice(0, 1)).map(levelLabel))]
    : [];
  const depthLabel = part
    ? part.name + ' · z = ' + selectedLevels.join(' → ')
    : 'Mặt vẽ · z = ' + plane / STEP;
  const [a, b] = parts;
  const skewPair =
    parts.length === 2 &&
    a.ends &&
    b.ends &&
    areSkew(xyz(a.ends[0]), xyz(a.ends[1]), xyz(b.ends[0]), xyz(b.ends[1]));
  const description3D = part
    ? 'Dùng − / + để nâng, hạ hình'
    : skewPair
      ? a.name + ' và ' + b.name + ' chéo nhau · Kéo để xoay'
      : shapes.length
        ? 'Kéo để xoay · Chạm nét để sửa'
        : 'Chèn hình hoặc thử hai đoạn chéo nhau';

  const description =
    mode === 'orbit' || (view && mode === 'select' && part)
      ? description3D
      : modes.find((m) => m[0] === mode)![3];
  const first = picked.at(-1);
  const renderOptions: RenderOptions = {
    ...scene,
    view,
    level,
    dark: theme === 'chalkboard',
    grid,
    axes,
    labels: labels || picked.length > 0,
    selected,
    first,
    stroke,
    dashed,
    color,
    target,
  };
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!active || studio3D || !canvas) return;
    const draw = () => renderSketch(canvas, renderOptions);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [
    active,
    studio3D,
    scene,
    view,
    level,
    theme,
    grid,
    axes,
    labels,
    selected,
    first,
    stroke,
    dashed,
    color,
    target,
  ]);
  function clean() {
    gesture.current = null;
    trace([]);
    show(undefined);
    setTarget(undefined);
  }
  function clearSelection() {
    select(undefined);
    pick([]);
    say('');
    clean();
  }
  function activate(next: Mode) {
    deactivate();
    clearSelection();
    if (next === 'rotate' || next === 'orbit') select(selected);
    setMode(next);
  }
  function frame(list = shapes) {
    const canvas = canvasRef.current;
    return framing(list, canvas?.clientWidth ?? 600, canvas?.clientHeight ?? 420);
  }
  function toggleSpace() {
    if (view) {
      setView(undefined);
      setPlane(0);
      activate('draw');
    } else {
      setView({ ...oblique, ...frame() });
      activate('orbit');
    }
  }
  function lift(delta: number) {
    if (part) {
      const moved = shapes.map((s) => (s.id === part.shape.id ? shiftDepth(s, delta) : s));
      commit(moved, '', true);
    } else {
      setPlane(plane + delta);
      say('');
    }
  }
  function example() {
    const el = canvasRef.current!;
    const sample = skewExample(el.clientWidth, el.clientHeight);
    const next = [...shapes, ...sample];
    commit(next);
    setView({ ...front, ...frame(next) });
    setPlane(0);
    setMode('orbit');
  }
  function commit(next: Shape[], note = '', keep = false) {
    setPast([...past.slice(-39), shapes]);
    setFuture([]);
    setShapes(rememberNames(next));
    if (!keep) select(undefined);
    pick([]);
    say(note);
  }
  function undo() {
    if (!past.length) return;
    clearSelection();
    setShapes(past[past.length - 1]);
    setPast(past.slice(0, -1));
    setFuture([...future, shapes]);
  }
  function redo() {
    if (!future.length) return;
    clearSelection();
    setShapes(future[future.length - 1]);
    setFuture(future.slice(0, -1));
    setPast([...past, shapes]);
  }
  function remove() {
    if (part) commit(editPart(shapes, part, { hidden: true }), 'Đã xóa ' + part.name);
  }
  useEffect(() => {
    if (!active || annotating) return;
    const keys = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')
      )
        return;
      if (e.key === 'Escape') {
        activate(view ? 'orbit' : 'draw');
        select(undefined);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        remove();
      } else if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        if (e.key.toLowerCase() === 'y' || e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });
  function pen() {
    return { id: crypto.randomUUID(), color, dashed };
  }
  function add(shape: Shape) {
    commit([...shapes, shape]);
  }
  function place(p: Point) {
    const old = nearest(p, points, 0.001);
    if (old) {
      say('Điểm ' + old.name + ' đã có tại đây.');
      pick([]);
      return;
    }
    add({ ...pen(), kind: 'point', p });
  }
  function divide(edge: Part, k: number) {
    if (!edge.ends) return;
    const pos = interpolate(...edge.ends, k);
    const old = nearest(pos, points, 0.001);
    if (old) {
      say('Điểm ' + old.name + ' đã có tại đây.');
      pick([]);
      return;
    }
    commit(editPart(shapes, edge, { marks: [...(edge.shape.sides?.[edge.index]?.marks ?? []), k] }));
  }
  function connect(a: Point, b: Point) {
    if (dist(a, b) < 0.01) {
      say('Chọn hai điểm khác nhau.');
      pick([]);
      return;
    }
    const same = parts.find(
      (p) =>
        p.ends &&
        ((dist(p.ends[0], a) < 0.01 && dist(p.ends[1], b) < 0.01) ||
          (dist(p.ends[1], a) < 0.01 && dist(p.ends[0], b) < 0.01))
    );
    if (same) {
      setMode('select');
      select(same.key);
      pick([]);
      return;
    }
    add({ ...pen(), kind: 'line', a, b });
  }
  function tap(p: Point) {
    const camera = lens();
    const vertex = camera.pick(p, points, !!view && mode !== 'point');
    const edge = camera.hit(
      p,
      parts.filter((it) => it.ends)
    );
    const q = camera.locate(p, points, magnet, !!view && mode !== 'point');
    say('');
    if (!q) {
      if (!first && edge && (mode === 'midpoint' || mode === 'ratio'))
        return divide(edge, mode === 'midpoint' ? 0.5 : ratio);
      say(edgeOnHint);
      return;
    }
    if (mode === 'point') return place(q);
    if (mode === 'line') {
      if (!first) return pick([q]);
      return connect(first, q);
    }
    if (mode === 'midpoint' || mode === 'ratio') {
      const k = mode === 'midpoint' ? 0.5 : ratio;
      if (!first && !vertex && edge) return divide(edge, k);
      if (!first) return pick([q]);
      if (dist(first, q) < 0.01) {
        say('Chọn hai điểm khác nhau.');
        return;
      }
      const same = parts.find(
        (it) => it.ends && it.ends.every((v) => dist(v, first) < 0.01 || dist(v, q) < 0.01)
      );
      if (same?.ends) return divide(same, dist(first, same.ends[0]) < 0.01 ? k : 1 - k);
      return place(interpolate(first, q, k));
    }
    if (mode === 'perp') {
      if (!first) return pick([q]);
      if (picked.length === 1 && (vertex || !edge)) return pick([first, q]);
      const ends = picked.length > 1 ? [picked[1], q] : edge?.ends;
      if (!ends) return;
      const foot = projection(picked[0], ends[0], ends[1]);
      if (!foot || dist(foot, picked[0]) < 0.01) {
        pick([]);
        say('Chọn một điểm ngoài đường và hai đầu mút khác nhau.');
        return;
      }
      connect(picked[0], foot);
    }
  }
  function stamp(kind: 'triangle' | 'square' | 'circle') {
    activate(view ? 'orbit' : 'draw');
    select(undefined);
    const el = canvasRef.current!;
    const x = roundGrid(view?.origin.x ?? el.clientWidth / 2),
      y = roundGrid(view?.origin.y ?? el.clientHeight / 2);
    const r =
      STEP *
      Math.max(1, Math.min(3, Math.floor((Math.min(el.clientWidth, el.clientHeight) - 64) / (2 * STEP))));
    if (kind === 'circle') return add({ ...pen(), kind: 'circle', cx: x, cy: y, r, depth: level });
    const square = kind === 'square';
    const a = { x: x - r, y: y - r },
      b = { x: x + r, y: y - r },
      c = { x: x + r, y: y + r },
      d = { x: x - r, y: y + r };
    add({
      ...pen(),
      kind: 'polygon',
      shapeName: square ? 'Hình vuông' : 'Tam giác vuông',
      points: (square ? [a, b, c, d] : [a, d, c]).map((p) => atDepth(p, level)),
      rightAngleIndex: square ? 0 : 1,
    });
  }
  function rotate(angle: number) {
    if (!shapes.length) return;
    const center = centerOf(part ? [part.shape] : shapes);
    commit(
      shapes.map((s) => (!part || part.shape.id === s.id ? transform(s, center, angle) : s)),
      '',
      true
    );
  }
  function recenter() {
    if (view) {
      setView({ ...view, ...frame() });
      return;
    }
    if (!shapes.length) return;
    const center = centerOf(shapes),
      canvas = canvasRef.current!;
    const x = roundGrid(canvas.clientWidth / 2 - center.x),
      y = roundGrid(canvas.clientHeight / 2 - center.y);
    commit(shapes.map((s) => transform(s, center, 0, x, y)));
  }

  function local(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 || !e.isPrimary || gesture.current) return;
    const start = local(e),
      hit = lens().hit(start, parts);
    e.currentTarget.setPointerCapture(e.pointerId);
    const shapeId = mode === 'rotate' ? part?.shape.id : hit?.shape.id;
    if (mode === 'select') select(hit?.key);
    const center = centerOf(shapeId ? shapes.filter((s) => s.id === shapeId) : shapes);
    gesture.current = {
      id: e.pointerId,
      view,
      start,
      center,
      part: hit,
      shapeId,
      path: [start],
      moved: false,
    };
    say('');
  }
  function revolve(g: Gesture, p: Point) {
    if (!g.view) return;
    const yaw = g.view.yaw + (p.x - g.start.x) * 0.009;
    const pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, g.view.pitch + (p.y - g.start.y) * 0.009));
    setView({ ...g.view, yaw, pitch });
  }
  function moving(g: Gesture, screen: Point) {
    const camera = lens();
    const p = camera.unproject(screen),
      start = camera.unproject(g.start);
    if (!p || !start) {
      say(edgeOnHint);
      return shapes;
    }
    const dx = p.x - start.x,
      dy = p.y - start.y;
    const { center, shapeId } = g;
    let angle = 0,
      x = 0,
      y = 0;
    if (mode === 'rotate') {
      angle =
        Math.atan2(p.y - center.y, p.x - center.x) - Math.atan2(start.y - center.y, start.x - center.x);
      const step = Math.PI / 12;
      if (Math.abs(angle - Math.round(angle / step) * step) < 0.045)
        angle = Math.round(angle / step) * step;
    } else {
      x = magnet ? roundGrid(dx) : dx;
      y = magnet ? roundGrid(dy) : dy;
    }
    return shapes.map((s) => (shapeId && shapeId !== s.id ? s : transform(s, center, angle, x, y)));
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const p = local(e);
    if (!g.moved && dist(p, g.start) < 5) return;
    g.moved = true;
    if (mode === 'orbit') return revolve(g, p);
    if (mode === 'select' || mode === 'rotate') {
      if (shapes.length && (mode === 'rotate' || g.part)) show(moving(g, p));
      return;
    }
    if (mode === 'draw') {
      if (dist(g.path.at(-1)!, p) >= 2) g.path.push(p);
      trace([...g.path]);
      if (smart) {
        const camera = lens();
        const q = camera.locate(p, points, magnet, false);
        if (q) setTarget(camera.project(q));
      }
    }
    if (mode === 'line') {
      const camera = lens();
      const end = camera.locate(p, points, magnet, !!view);
      const start = first ?? camera.locate(g.start, points, magnet, !!view);
      if (!end || !start) return;
      trace([camera.project(start), camera.project(end)]);
      setTarget(camera.project(end));
    }
  }
  function up(e: PointerEvent<HTMLCanvasElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const p = local(e);
    const moved = g.moved || dist(g.start, p) >= 5;
    clean();
    if (mode === 'orbit') {
      if (moved) return revolve(g, p);
      select(g.part?.key);
      return;
    }
    if (mode === 'select' || mode === 'rotate') {
      if (moved && shapes.length && (mode === 'rotate' || g.part)) commit(moving(g, p), '', true);
      return;
    }
    const camera = lens();
    if (mode === 'line' && moved) {
      const a = first ?? camera.locate(g.start, points, magnet, !!view),
        b = camera.locate(p, points, magnet, !!view);
      if (!a || !b) {
        say(edgeOnHint);
        return;
      }
      return connect(a, b);
    }
    if (mode !== 'draw') return tap(p);
    if (!moved) {
      if (g.part) {
        setMode('select');
        select(g.part.key);
      }
      return;
    }
    if (!camera.unproject(p)) {
      say(edgeOnHint);
      return;
    }
    const raw = [...g.path, p].map((v) => atDepth(camera.unproject(v)!, 0));
    if (raw.length === 2) raw.splice(1, 0, interpolate(g.start, p, 0.5));
    const result = recognizeAndBeautifyStroke(raw, { ...pen(), autoBeautify: smart });
    const flat = smart ? align(result, magnet, onPlane(points, level)) : result;
    const final = flat && shiftDepth(flat, level);
    if (!final) {
      say('Nét quá ngắn để căn ô. Kéo dài hơn hoặc tắt Căn ô.');
      return;
    }
    if (final.kind === 'line') connect(final.a, final.b);
    else add(final);
  }
  function exportCanvas() {
    const el = canvasRef.current;
    if (!el) return;
    renderSketch(el, {
      ...renderOptions,
      selected: undefined,
      first: undefined,
      target: undefined,
      stroke: [],
    });
    download(el.toDataURL(), 'bang.png');
    renderSketch(el, renderOptions);
  }

  if (studio3D) {
    return (
      <section aria-label="Bảng vẽ 3D thật" className="sketch-board">
        <SpatialBoard3D
          theme={theme}
          color={color}
          shapes2D={shapes}
          onSwitch2D={() => setStudio3D(false)}
          importTrigger={import3DTrigger}
        />
      </section>
    );
  }

  return (
    <section aria-label="Công cụ bảng vẽ" className="sketch-board">
      <div className="sketch-tools">
        <div>
          <button title="Chèn nhanh tam giác vuông" onClick={() => stamp('triangle')}>
            <Triangle />
            Tam giác
          </button>
          <button title="Chèn nhanh hình vuông" onClick={() => stamp('square')}>
            <Square />
            Vuông
          </button>
          <button title="Chèn nhanh đường tròn" onClick={() => stamp('circle')}>
            <Circle />
            Tròn
          </button>
          <button
            className="space-toggle"
            title={view ? 'Trở về bảng phẳng' : 'Xoay bảng trong không gian'}
            aria-pressed={!!view}
            onClick={toggleSpace}
          >
            <Rotate3D />
            {view ? 'Về 2D' : 'Xoay 3D'}
          </button>
          <button
            className="space-toggle"
            title="Mở Bảng vẽ 3D thật (tạo khối từ đáy 2D, mặt phẳng, giao tuyến, thước đo, thiết diện)"
            onClick={() => {
              if (shapes.length > 0) setImport3DTrigger((n) => n + 1);
              setStudio3D(true);
            }}
          >
            <Box />
            3D Thật
          </button>
        </div>
        <div>
          <button
            title="Nắn hình khi vẽ tay"
            aria-pressed={smart}
            onClick={() => {
              setSmart(!smart);
              activate('draw');
            }}
          >
            <Sparkles />
            Tự chỉnh nét
          </button>
          <button
            title="Căn vào giao điểm lưới"
            aria-pressed={magnet}
            onClick={() => {
              setMagnet(!magnet);
              if (!magnet) {
                setGrid(true);
                setSmart(true);
              }
            }}
          >
            <Magnet />
            Căn ô
          </button>
          <button title="Bật/tắt lưới ô ly" aria-pressed={grid} onClick={() => setGrid(!grid)}>
            <Grid2X2 />
          </button>
          <button
            title={view ? 'Trục Oxyz' : 'Trục Oxy'}
            aria-pressed={axes}
            onClick={() => setAxes(!axes)}
          >
            <Axis3D />
          </button>
          <button title="Hiện tên điểm" aria-pressed={labels} onClick={() => setLabels(!labels)}>
            <Tags />
          </button>
          <button title="Nét đứt" aria-pressed={dashed} onClick={() => setDashed(!dashed)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12h20" stroke="currentColor" strokeWidth="2.5" strokeDasharray="5 3" />
            </svg>
          </button>
        </div>
        <div>
          <button title="Hoàn tác nét vừa vẽ" disabled={!past.length} onClick={undo}>
            <Undo2 />
          </button>
          <button title="Làm lại nét vẽ" disabled={!future.length} onClick={redo}>
            <Redo2 />
          </button>
          <button title="Đưa hình về giữa bảng" disabled={!shapes.length} onClick={recenter}>
            <Focus />
          </button>
          <button title="Tải bảng vẽ PNG" onClick={exportCanvas}>
            <Download />
          </button>
          <button
            title="Xóa hết hình"
            disabled={!shapes.length}
            onClick={() => {
              clean();
              commit([], 'Đã xóa bảng. Bấm Hoàn tác để khôi phục.');
            }}
          >
            <Trash2 />
          </button>
        </div>
      </div>
      {view && (
        <div className="space-tools" aria-label="Góc nhìn và độ sâu" role="group">
          <button title="Kéo để xoay 3D" aria-pressed={mode === 'orbit'} onClick={() => activate('orbit')}>
            <Rotate3D /> Xoay
          </button>
          <label title="Góc nhìn bảng vẽ">
            <ScanEye />
            <select
              aria-label="Góc nhìn bảng vẽ"
              value={
                view.yaw === 0 && view.pitch === 0
                  ? 'front'
                  : view.yaw === oblique.yaw && view.pitch === oblique.pitch
                    ? 'tilt'
                    : view.yaw === Math.PI / 2 && view.pitch === 0
                      ? 'side'
                      : 'free'
              }
              onChange={(e) => {
                const pose =
                  e.target.value === 'front'
                    ? front
                    : e.target.value === 'side'
                      ? { yaw: Math.PI / 2, pitch: 0 }
                      : oblique;
                setView({ ...view, ...pose });
                say('');
              }}
            >
              <option value="tilt">Góc xiên</option>
              <option value="front">Chính diện</option>
              <option value="side">Nhìn cạnh</option>
              <option value="free" disabled>
                Tự do
              </option>
            </select>
          </label>
          <div className="level-stepper">
            <button
              aria-label={part ? 'Hạ hình một ô' : 'Hạ mặt vẽ một ô'}
              title="Giảm độ sâu một ô"
              onClick={() => lift(-STEP)}
            >
              <Minus />
            </button>
            <output title="Độ sâu tính theo ô">{depthLabel}</output>
            <button
              aria-label={part ? 'Nâng hình một ô' : 'Nâng mặt vẽ một ô'}
              title="Tăng độ sâu một ô"
              onClick={() => lift(STEP)}
            >
              <Plus />
            </button>
          </div>
          <button
            title="Thu khung nhìn"
            aria-label="Thu nhỏ bảng"
            disabled={view.zoom <= 0.12}
            onClick={() => setView({ ...view, zoom: view.zoom / 1.25 })}
          >
            <Minus />
          </button>
          <button title="Vừa khung nhìn" onClick={recenter}>
            <Maximize2 />
          </button>
          <button
            title="Phóng khung nhìn"
            aria-label="Phóng to bảng"
            disabled={view.zoom > 3}
            onClick={() => setView({ ...view, zoom: view.zoom * 1.25 })}
          >
            <Plus />
          </button>
        </div>
      )}
      <div className={'sketch-paper mode-' + mode + (below ? ' actions-below' : '')}>
        <canvas
          ref={canvasRef}
          aria-label="Bảng vẽ tự do"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={clean}
          onLostPointerCapture={() => {
            if (gesture.current) clean();
          }}
        />
        {view && mode === 'orbit' && !shapes.length && !annotating && (
          <button className="skew-example" onClick={example}>
            Thử hai đoạn chéo nhau
          </button>
        )}
        {part && (mode === 'select' || mode === 'orbit') && !annotating && (
          <SegmentActions
            label={part.name}
            color={part.color}
            dashed={part.dashed}
            divide={part.ends ? (k) => divide(part, k) : undefined}
            remove={remove}
            close={clearSelection}
            update={(style) => commit(editPart(shapes, part, style), '', true)}
          >
            <button title="Xoay hình đang chọn" onClick={() => activate('rotate')}>
              <RotateCw />
            </button>
          </SegmentActions>
        )}
        {mode === 'rotate' && (
          <div className="floatbar sketch-rotation">
            <strong>{part ? 'Hình chứa ' + part.name : 'Cả bảng'}</strong>
            <button onClick={() => rotate(-Math.PI / 2)}>−90°</button>
            <button onClick={() => rotate(Math.PI / 2)}>+90°</button>
            {part && <button onClick={clearSelection}>Cả bảng</button>}
            <button onClick={() => activate('draw')}>Xong</button>
          </div>
        )}
        {mode === 'ratio' && (
          <div className="floatbar sketch-rotation">
            <span>AM / AB</span>
            <RatioPicker value={ratio} onChange={setRatio} />
          </div>
        )}
      </div>
      <div className="sketch-status">
        {view && (
          <span className="cross-count" title="Số giao điểm được tạo tự động">
            {crossings.length} giao điểm
          </span>
        )}
        <span role="status">
          {!saved
            ? 'Chưa lưu được. Hãy tải bảng vẽ PNG.'
            : annotating
              ? 'Đang chú thích. Nhấn Esc để trở lại bảng vẽ.'
              : message ||
                (picked.length
                  ? mode === 'perp' && picked.length === 1
                    ? 'Chọn đoạn hoặc hai điểm trên đường thẳng'
                    : 'Chọn điểm tiếp theo'
                  : mode === 'draw' && !shapes.length
                    ? 'Vẽ tay hoặc chèn hình ở thanh trên'
                    : description)}
        </span>
        <select
          aria-label="Chọn nét trên bảng"
          value={selected ?? ''}
          disabled={!parts.length}
          onChange={(e) => {
            activate('select');
            select(e.target.value || undefined);
          }}
        >
          <option value="">Chọn nét</option>
          {parts.map((p, i) => (
            <option key={p.key} value={p.key}>
              {i + 1}. {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="construct" role="group" aria-label={view ? 'Dựng trên bảng 3D' : 'Dựng hình phẳng'}>
        {modes.map(([id, label, Icon, hint]) => (
          <button
            key={id}
            title={hint}
            aria-pressed={!annotating && mode === id}
            onClick={() => activate(id)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
