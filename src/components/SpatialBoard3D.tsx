import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { OrthographicCamera, Raycaster, Plane, Vector2, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Axis3D,
  CircleDot,
  ClipboardCopy,
  Divide,
  Download,
  Image as ImageIcon,
  Layers,
  Minus,
  MousePointer2,
  Pause,
  Play,
  Plus,
  Redo2,
  Rotate3D,
  Ruler,
  Scissors,
  Slash,
  SkipBack,
  SkipForward,
  Trash2,
  Undo2,
  Waypoints,
} from 'lucide-react';
import type { Shape } from '../geometry/sketch';
import type { BoardTheme, Vec3 } from '../geometry/types';
import {
  computePlaneIntersectionLine,
  computeSolidSlicePolygon,
  computeSpatialEdgeVisibility,
  createBasePreset,
  createEmptySpatialScene,
  edgeStyleKey,
  ensureOutwardFaces,
  extractBaseFromSketch2D,
  extrudeBaseToSolid,
  fmtNum,
  intersectSegmentWithPlane,
  measureAngleBetweenLinesDeg,
  measureAngleBetweenPlanesDeg,
  measureAngleLinePlaneDeg,
  measureDistance,
  measureDistPointToPlane,
  nextPointLabel,
  parallelEndpointsThroughPoint,
  perpendicularFootLine,
  perpendicularFootPlane,
  type ExtrudeKind,
  type SpatialScene,
} from '../geometry/spatial3D';
import { vecAdd, vecLen, vecLerp, vecNormalize, vecScale, vecSub } from '../geometry/visibility';
import { download, useSaved } from '../storage';

type Tool3D =
  | 'orbit'
  | 'point'
  | 'segment'
  | 'midpoint'
  | 'plane'
  | 'perp_line'
  | 'perp_plane'
  | 'parallel'
  | 'measure_len'
  | 'measure_angle_lines'
  | 'measure_dist_plane';

type PresetView = 'textbook' | 'front' | 'side' | 'top';
type BasePreset = 'triangle' | 'square' | 'parallelogram' | 'trapezoid' | 'circle';

const TOOL_LIST: {
  id: Tool3D;
  label: string;
  icon: typeof Rotate3D;
  need: number;
  hint: string;
  steps?: string[];
}[] = [
  { id: 'orbit', label: 'Xoay 3D', icon: Rotate3D, need: 0, hint: 'Kéo chuột/ngón tay để xoay hình · Cuộn để phóng to/thu nhỏ' },
  { id: 'point', label: 'Đặt điểm', icon: CircleDot, need: 0, hint: 'Chạm lên lưới sàn y = 0 để thêm điểm mới (kéo để xoay)' },
  {
    id: 'segment',
    label: 'Nối đoạn',
    icon: Slash,
    need: 2,
    hint: 'Chọn 2 đỉnh để nối thành đoạn thẳng',
    steps: ['Chọn đỉnh đầu', 'Chọn đỉnh cuối'],
  },
  {
    id: 'midpoint',
    label: 'Trung điểm',
    icon: Divide,
    need: 2,
    hint: 'Chọn 2 đỉnh để tạo trung điểm M ở giữa',
    steps: ['Chọn đầu mút thứ 1', 'Chọn đầu mút thứ 2'],
  },
  {
    id: 'plane',
    label: 'Mặt phẳng',
    icon: Layers,
    need: 3,
    hint: 'Chọn 3 đỉnh không thẳng hàng để tô mặt phẳng & tự cắt giao tuyến',
    steps: ['Chọn đỉnh thứ 1 của mặt phẳng', 'Chọn đỉnh thứ 2 của mặt phẳng', 'Chọn đỉnh thứ 3 (cuối cùng)'],
  },
  {
    id: 'perp_line',
    label: 'Hạ ⊥ đường',
    icon: Axis3D,
    need: 3,
    hint: 'Hạ đường vuông góc từ điểm P xuống đường thẳng AB',
    steps: ['Chọn điểm P cần hạ vuông góc', 'Chọn điểm A trên đường thẳng', 'Chọn điểm B trên đường thẳng'],
  },
  {
    id: 'perp_plane',
    label: 'Hạ ⊥ mặt',
    icon: MousePointer2,
    need: 4,
    hint: 'Hạ đường vuông góc từ điểm P xuống mặt phẳng (ABC)',
    steps: ['Chọn điểm P cần hạ vuông góc', 'Chọn đỉnh A của mặt phẳng', 'Chọn đỉnh B của mặt phẳng', 'Chọn đỉnh C của mặt phẳng'],
  },
  {
    id: 'parallel',
    label: 'Song song //',
    icon: Waypoints,
    need: 3,
    hint: 'Dựng đường đi qua P và song song với đường thẳng AB',
    steps: ['Chọn điểm P đường thẳng đi qua', 'Chọn điểm A của đường chuẩn', 'Chọn điểm B của đường chuẩn'],
  },
  {
    id: 'measure_len',
    label: 'Đo độ dài',
    icon: Ruler,
    need: 2,
    hint: 'Chọn 2 đỉnh để đo khoảng cách giữa chúng',
    steps: ['Chọn điểm thứ 1', 'Chọn điểm thứ 2'],
  },
  {
    id: 'measure_angle_lines',
    label: 'Góc 2 đường',
    icon: Ruler,
    need: 4,
    hint: 'Chọn 4 đỉnh: 2 đỉnh đường AB và 2 đỉnh đường CD',
    steps: ['Chọn điểm A (đường 1)', 'Chọn điểm B (đường 1)', 'Chọn điểm C (đường 2)', 'Chọn điểm D (đường 2)'],
  },
  {
    id: 'measure_dist_plane',
    label: 'KC điểm→mặt',
    icon: Ruler,
    need: 4,
    hint: 'Chọn điểm P rồi 3 đỉnh A, B, C của mặt phẳng (ABC)',
    steps: ['Chọn điểm P cần tính khoảng cách', 'Chọn đỉnh A của mặt phẳng', 'Chọn đỉnh B của mặt phẳng', 'Chọn đỉnh C của mặt phẳng'],
  },
];

const PLANE_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

interface Props {
  theme: BoardTheme;
  color: string;
  shapes2D: Shape[];
  onSwitch2D: () => void;
  importTrigger?: number;
}

function makeInitialScene(): SpatialScene {
  const base = createBasePreset('parallelogram');
  const built = extrudeBaseToSolid(base, 'pyramid_sa', 3.2, 1);
  return {
    points: built.points,
    solids: [built.solid],
    segments: built.segments,
    planes: [],
    measurements: [],
  };
}

export function SpatialBoard3D({ theme, color, shapes2D, onSwitch2D, importTrigger = 0 }: Props) {
  const dark = theme === 'chalkboard';
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<OrthographicCamera | null>(null);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    vertexId: string | null;
    edge: { from: string; to: string; key: string; segId?: string } | null;
  } | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<{
    from: string;
    to: string;
    key: string;
    segId?: string;
  } | null>(null);

  const initialDefault = useMemo(() => makeInitialScene(), []);
  const [scene, setScene] = useSaved<SpatialScene>('spatial3d_v1', initialDefault);
  const [past, setPast] = useState<SpatialScene[]>([]);
  const [future, setFuture] = useState<SpatialScene[]>([]);
  const [tool, setTool] = useState<Tool3D>('orbit');
  const [picked, setPicked] = useState<string[]>([]);
  const [viewPreset, setViewPreset] = useState<PresetView>('textbook');
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [planeHeight, setPlaneHeight] = useState(0);
  const [extrudeHeight, setExtrudeHeight] = useState(3.2);
  const [basePreset, setBasePreset] = useState<BasePreset>('parallelogram');
  const [sliceOn, setSliceOn] = useState(false);
  const [sliceDir, setSliceDir] = useState<'y' | 'x' | 'z'>('y');
  const [sliceOffset, setSliceOffset] = useState(0.5);
  const [currentStep, setCurrentStep] = useState<number>(999);
  const [playing, setPlaying] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [frame, setFrame] = useState<{ camera: OrthographicCamera; w: number; h: number }>();

  const maxStep = useMemo(() => {
    let m = 1;
    for (const s of scene.solids) m = Math.max(m, s.step);
    for (const s of scene.segments) m = Math.max(m, s.step);
    for (const p of scene.planes) m = Math.max(m, p.step);
    for (const ms of scene.measurements) m = Math.max(m, ms.step);
    return m;
  }, [scene]);

  const effectiveStep = Math.min(currentStep, maxStep);

  function commit(next: SpatialScene, msg?: string) {
    setPast((p) => [...p.slice(-39), scene]);
    setFuture([]);
    setScene(next);
    setCurrentStep(999);
    if (msg) setStatusMsg(msg);
  }

  function undo() {
    if (!past.length) return;
    setFuture((f) => [...f, scene]);
    setScene(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    setPicked([]);
    setStatusMsg('Đã hoàn tác.');
  }

  function redo() {
    if (!future.length) return;
    setPast((p) => [...p, scene]);
    setScene(future[future.length - 1]);
    setFuture((f) => f.slice(0, -1));
    setPicked([]);
    setStatusMsg('Đã làm lại.');
  }

  function buildFromBase(kind: ExtrudeKind, useSketch: boolean) {
    let baseXZ: [number, number][];
    if (useSketch) {
      const extracted = extractBaseFromSketch2D(shapes2D);
      if (!extracted) {
        setStatusMsg('Bảng 2D chưa có đa giác/đường tròn hoặc đủ 3 đoạn. Đã dùng đáy đang chọn.');
        baseXZ = createBasePreset(basePreset);
      } else {
        baseXZ = extracted.baseXZ;
        if (extracted.isCircle && (kind === 'prism' || kind === 'pyramid_so' || kind === 'pyramid_sa')) {
          kind = kind === 'prism' ? 'cylinder' : 'cone';
        }
      }
    } else {
      baseXZ = createBasePreset(basePreset);
    }

    const built = extrudeBaseToSolid(baseXZ, kind, extrudeHeight, 1);
    commit(
      {
        points: built.points,
        solids: [built.solid],
        segments: built.segments,
        planes: [],
        measurements: [],
      },
      `Đã tạo ${built.solid.name} (cao ${fmtNum(extrudeHeight)}).`
    );
    setPicked([]);
  }

  // Triggered when user clicks "Đưa sang 3D" from 2D SketchPad
  const lastImport = useRef(0);
  useEffect(() => {
    if (importTrigger > 0 && importTrigger !== lastImport.current) {
      lastImport.current = importTrigger;
      buildFromBase('pyramid_sa', true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importTrigger]);

  // Step-by-step playback timer
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setCurrentStep((s) => {
        if (s >= maxStep) {
          setPlaying(false);
          return maxStep;
        }
        return s + 1;
      });
    }, 1100);
    return () => window.clearInterval(id);
  }, [playing, maxStep]);

  // Keyboard shortcuts (Ctrl+Z/Y, Esc)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement)?.closest('input,textarea,select')) return;
      if (ev.key === 'Escape') {
        setTool('orbit');
        setPicked([]);
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        if (ev.shiftKey) redo();
        else undo();
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') {
        ev.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Three.js OrthographicCamera + OrbitControls (projection engine matching Hình học 3D)
  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const camera = new OrthographicCamera(-4, 4, 4, -4, 0.01, 200);
    const controls = new OrbitControls(camera, el);
    cameraRef.current = camera;
    controlsRef.current = controls;
    controls.minZoom = 0.4;
    controls.maxZoom = 4.5;
    controls.enableDamping = false;
    controls.target.set(0, 1.3, 0);

    const poses: Record<PresetView, Vec3> = {
      textbook: [4.8, 3.6, 8.2],
      front: [0, 1.3, 10],
      side: [10, 1.3, 0],
      top: [0, 12, 0.001],
    };
    camera.position.set(...poses[viewPreset]);
    controls.update();

    const update = () => {
      camera.updateMatrixWorld();
      setFrame({ camera: camera.clone(), w: el.clientWidth, h: el.clientHeight });
    };
    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const px = Math.max(18, Math.min((w - 80) / 5.4, (h - 80) / 5.2));
      camera.left = -w / (2 * px);
      camera.right = -camera.left;
      camera.top = h / (2 * px);
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      update();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    controls.addEventListener('change', update);
    resize();

    return () => {
      ro.disconnect();
      controls.removeEventListener('change', update);
      controls.dispose();
    };
  }, [viewPreset]);

  // Luôn cho phép kéo chuột xoay hình 3D mượt ngay cả khi đang cầm dụng cụ dựng hình.
  // Nhấn thả ngắn (< 6px) mới tính là chọn đỉnh hoặc đặt điểm!
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.enabled = true;
    }
  }, [tool]);

  // Compute live plane-plane intersection lines & segment-plane piercing points
  const activePlanes = useMemo(
    () => scene.planes.filter((p) => p.step <= effectiveStep),
    [scene.planes, effectiveStep]
  );

  const planeIntersections = useMemo(() => {
    const out: { key: string; a: Vec3; b: Vec3; label: string }[] = [];
    for (let i = 0; i < activePlanes.length; i++) {
      for (let j = i + 1; j < activePlanes.length; j++) {
        const p1 = activePlanes[i];
        const p2 = activePlanes[j];
        const pts1 = p1.pointIds.map((id) => scene.points[id]) as [Vec3, Vec3, Vec3];
        const pts2 = p2.pointIds.map((id) => scene.points[id]) as [Vec3, Vec3, Vec3];
        if (pts1.some((v) => !v) || pts2.some((v) => !v)) continue;
        const line = computePlaneIntersectionLine(pts1, pts2, 3.0);
        if (line) {
          out.push({ key: `${p1.id}-${p2.id}`, a: line[0], b: line[1], label: `${p1.name} ∩ ${p2.name}` });
        }
      }
    }
    return out;
  }, [activePlanes, scene.points]);

  const piercingPoints = useMemo(() => {
    const out: { key: string; pos: Vec3 }[] = [];
    const activeSegs = scene.segments.filter((s) => s.step <= effectiveStep);
    for (const pl of activePlanes) {
      const pPts = pl.pointIds.map((id) => scene.points[id]) as [Vec3, Vec3, Vec3];
      if (pPts.some((v) => !v)) continue;
      for (const seg of activeSegs) {
        if (pl.pointIds.includes(seg.from) || pl.pointIds.includes(seg.to)) continue;
        const a = scene.points[seg.from];
        const b = scene.points[seg.to];
        if (!a || !b) continue;
        const hit = intersectSegmentWithPlane(a, b, pPts);
        if (hit && !out.some((x) => vecLen(vecSub(x.pos, hit)) < 0.05)) {
          out.push({ key: `${pl.id}-${seg.id}`, pos: hit });
        }
      }
    }
    return out;
  }, [activePlanes, scene.segments, scene.points, effectiveStep]);

  function executeConstruction(ids: string[]) {
    const nextStep = maxStep + 1;
    const pts = scene.points;

    if (tool === 'segment') {
      const [a, b] = ids;
      commit(
        {
          ...scene,
          segments: [...scene.segments, { id: `seg-${Date.now()}`, from: a, to: b, color, step: nextStep }],
        },
        `Đã nối đoạn ${a}${b} (độ dài ${fmtNum(measureDistance(pts[a], pts[b]))}).`
      );
    } else if (tool === 'midpoint') {
      const [a, b] = ids;
      const m = vecLerp(pts[a], pts[b], 0.5);
      const label = nextPointLabel(pts, 'M');
      commit(
        {
          ...scene,
          points: { ...pts, [label]: m },
          segments: [...scene.segments],
        },
        `Đã lấy trung điểm ${label} của ${a}${b}.`
      );
    } else if (tool === 'plane') {
      const [a, b, c] = ids;
      const n = vecSub(pts[b], pts[a]);
      const m = vecSub(pts[c], pts[a]);
      if (vecLen([n[1] * m[2] - n[2] * m[1], n[2] * m[0] - n[0] * m[2], n[0] * m[1] - n[1] * m[0]]) < 1e-4) {
        setStatusMsg('3 điểm thẳng hàng, không tạo được mặt phẳng.');
        setPicked([]);
        return;
      }
      const pColor = PLANE_COLORS[scene.planes.length % PLANE_COLORS.length];
      commit(
        {
          ...scene,
          planes: [
            ...scene.planes,
            {
              id: `pl-${Date.now()}`,
              name: `(${a}${b}${c})`,
              pointIds: [a, b, c],
              color: pColor,
              step: nextStep,
            },
          ],
        },
        `Đã tô mặt phẳng (${a}${b}${c}). Nếu cắt mặt khác, giao tuyến sẽ tự hiện nét cam!`
      );
    } else if (tool === 'perp_line') {
      const [p, a, b] = ids;
      const foot = perpendicularFootLine(pts[p], pts[a], pts[b]);
      if (!foot) {
        setStatusMsg('Hai điểm đường thẳng trùng nhau.');
        return;
      }
      const label = nextPointLabel(pts, 'H');
      commit(
        {
          ...scene,
          points: { ...pts, [label]: foot },
          segments: [
            ...scene.segments,
            {
              id: `perp-l-${Date.now()}`,
              from: p,
              to: label,
              color: '#0891b2',
              dashed: true,
              rightAngle: { vertex: label, a: p, b: a },
              step: nextStep,
            },
          ],
        },
        `Đã hạ ${p}${label} ⊥ ${a}${b} (độ dài ${fmtNum(measureDistance(pts[p], foot))}).`
      );
    } else if (tool === 'perp_plane') {
      const [p, a, b, c] = ids;
      const foot = perpendicularFootPlane(pts[p], pts[a], pts[b], pts[c]);
      if (!foot) {
        setStatusMsg('3 điểm mặt phẳng thẳng hàng.');
        return;
      }
      const label = nextPointLabel(pts, 'H');
      const d = measureDistPointToPlane(pts[p], [pts[a], pts[b], pts[c]]);
      commit(
        {
          ...scene,
          points: { ...pts, [label]: foot },
          segments: [
            ...scene.segments,
            {
              id: `perp-p-${Date.now()}`,
              from: p,
              to: label,
              color: '#0d9488',
              dashed: true,
              rightAngle: { vertex: label, a: p, b: a },
              step: nextStep,
            },
          ],
          measurements: [
            ...scene.measurements,
            {
              id: `ms-dp-${Date.now()}`,
              kind: 'dist_point_plane',
              label: `d(${p}, (${a}${b}${c}))`,
              valueText: fmtNum(d),
              anchorIds: [p, label],
              step: nextStep,
            },
          ],
        },
        `Đã hạ ${p}${label} ⊥ (${a}${b}${c}) · d = ${fmtNum(d)}.`
      );
    } else if (tool === 'parallel') {
      const [p, a, b] = ids;
      const ends = parallelEndpointsThroughPoint(pts[p], pts[a], pts[b], 1.5);
      if (!ends) return;
      const l1 = nextPointLabel(pts, 'E');
      const temp = { ...pts, [l1]: ends[0] };
      const l2 = nextPointLabel(temp, 'F');
      commit(
        {
          ...scene,
          points: { ...temp, [l2]: ends[1] },
          segments: [
            ...scene.segments,
            { id: `par-${Date.now()}`, from: l1, to: l2, color: '#9333ea', step: nextStep },
          ],
        },
        `Đã dựng đường thẳng qua ${p} song song với ${a}${b}.`
      );
    } else if (tool === 'measure_len') {
      const [a, b] = ids;
      const d = measureDistance(pts[a], pts[b]);
      commit(
        {
          ...scene,
          measurements: [
            ...scene.measurements,
            {
              id: `ms-len-${Date.now()}`,
              kind: 'length',
              label: `${a}${b}`,
              valueText: fmtNum(d),
              anchorIds: [a, b],
              step: nextStep,
            },
          ],
        },
        `Độ dài ${a}${b} = ${fmtNum(d)} đơn vị.`
      );
    } else if (tool === 'measure_angle_lines') {
      const [a, b, c, d] = ids;
      const deg = measureAngleBetweenLinesDeg(pts[a], pts[b], pts[c], pts[d]);
      commit(
        {
          ...scene,
          measurements: [
            ...scene.measurements,
            {
              id: `ms-ang-${Date.now()}`,
              kind: 'angle_lines',
              label: `∠(${a}${b}, ${c}${d})`,
              valueText: `${fmtNum(deg)}°`,
              anchorIds: [a, b, c, d],
              step: nextStep,
            },
          ],
        },
        `Góc giữa ${a}${b} và ${c}${d} ≈ ${fmtNum(deg)}°.`
      );
    } else if (tool === 'measure_dist_plane') {
      const [p, a, b, c] = ids;
      const d = measureDistPointToPlane(pts[p], [pts[a], pts[b], pts[c]]);
      const ang = measureAngleLinePlaneDeg(pts[p], pts[a], [pts[a], pts[b], pts[c]]);
      commit(
        {
          ...scene,
          measurements: [
            ...scene.measurements,
            {
              id: `ms-d-${Date.now()}`,
              kind: 'dist_point_plane',
              label: `d(${p}, (${a}${b}${c}))`,
              valueText: `${fmtNum(d)} (∠${p}${a} ≈ ${fmtNum(ang)}°)`,
              anchorIds: [p, a, b, c],
              step: nextStep,
            },
          ],
        },
        `Khoảng cách d(${p}, (${a}${b}${c})) ≈ ${fmtNum(d)}.`
      );
    }
    setPicked([]);
  }

  function divideSelectedEdge(ratio: number) {
    if (!selectedEdge) return;
    const pa = scene.points[selectedEdge.from];
    const pb = scene.points[selectedEdge.to];
    if (!pa || !pb) return;
    const pos = vecLerp(pa, pb, ratio);
    const preferred = ratio === 0.5 ? 'M' : 'N';
    const label = nextPointLabel(scene.points, preferred);
    commit(
      {
        ...scene,
        points: { ...scene.points, [label]: pos },
      },
      ratio === 0.5
        ? `Đã lấy trung điểm ${label} của cạnh ${selectedEdge.from}${selectedEdge.to}.`
        : `Đã lấy điểm ${label} trên ${selectedEdge.from}${selectedEdge.to} tỉ lệ ${Math.round(ratio * 100)}%.`
    );
  }

  function styleSelectedEdge(patch: { color?: string; dashed?: boolean; hidden?: boolean }) {
    if (!selectedEdge) return;
    if (selectedEdge.segId) {
      if (patch.hidden) {
        commit(
          {
            ...scene,
            segments: scene.segments.filter((s) => s.id !== selectedEdge.segId),
          },
          `Đã xóa đoạn ${selectedEdge.from}${selectedEdge.to}.`
        );
        setSelectedEdge(null);
        return;
      }
      commit({
        ...scene,
        segments: scene.segments.map((s) =>
          s.id === selectedEdge.segId
            ? {
                ...s,
                ...(patch.color !== undefined ? { color: patch.color } : {}),
                ...(patch.dashed !== undefined ? { dashed: patch.dashed } : {}),
              }
            : s
        ),
      });
      return;
    }

    const prevStyle = scene.edgeStyles?.[selectedEdge.key] ?? {};
    commit(
      {
        ...scene,
        edgeStyles: {
          ...(scene.edgeStyles ?? {}),
          [selectedEdge.key]: { ...prevStyle, ...patch },
        },
      },
      patch.hidden ? `Đã ẩn cạnh ${selectedEdge.from}${selectedEdge.to}.` : undefined
    );
    if (patch.hidden) setSelectedEdge(null);
  }

  function handlePickEdge(edge: { from: string; to: string; key: string; segId?: string }) {
    if (tool === 'orbit') {
      setSelectedEdge((cur) => (cur?.key === edge.key && cur?.segId === edge.segId ? null : edge));
      return;
    }
    if (tool === 'midpoint' || tool === 'measure_len') {
      executeConstruction([edge.from, edge.to]);
      return;
    }
    if ((tool === 'perp_line' || tool === 'parallel') && picked.length === 1) {
      executeConstruction([picked[0], edge.from, edge.to]);
      return;
    }
    if (tool === 'measure_angle_lines' && (picked.length === 0 || picked.length === 2)) {
      const next = [...picked, edge.from, edge.to];
      if (next.length >= 4) executeConstruction(next);
      else setPicked(next);
      return;
    }
    setSelectedEdge(edge);
  }

  function handlePickPoint(id: string) {
    if (tool === 'orbit' || tool === 'point') return;
    const def = TOOL_LIST.find((t) => t.id === tool)!;
    if (picked.includes(id)) {
      setPicked((prev) => prev.filter((x) => x !== id));
      return;
    }
    const next = [...picked, id];
    if (next.length >= def.need) {
      executeConstruction(next);
    } else {
      setPicked(next);
    }
  }

  function placePointAtClientXY(clientX: number, clientY: number) {
    if (tool !== 'point' || !frame || !hostRef.current) return;
    const rect = hostRef.current.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new Raycaster();
    raycaster.setFromCamera(ndc, frame.camera);
    const floor = new Plane(new Vector3(0, 1, 0), -planeHeight);
    const hit = new Vector3();
    if (!raycaster.ray.intersectPlane(floor, hit)) return;
    const snapped: Vec3 = [
      Math.round(hit.x * 2) / 2,
      planeHeight,
      Math.round(hit.z * 2) / 2,
    ];
    const label = nextPointLabel(scene.points);
    commit(
      {
        ...scene,
        points: { ...scene.points, [label]: snapped },
      },
      `Đã đặt điểm ${label} tại (${snapped[0]}; ${snapped[1]}; ${snapped[2]}).`
    );
  }

  async function exportImage(mode: 'svg' | 'png' | 'copy') {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);

    if (mode === 'svg') {
      const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
      download(URL.createObjectURL(blob), 'hinh-ve-3d-toan11.svg');
      setStatusMsg('Đã tải file vector SVG sắc nét.');
      return;
    }

    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = async () => {
      const scale = 2;
      const w = svgEl.clientWidth || 800;
      const h = svgEl.clientHeight || 520;
      const canvas = document.createElement('canvas');
      canvas.width = w * scale;
      canvas.height = h * scale;
      const ctx = canvas.getContext('2d')!;
      if (mode === 'copy') {
        ctx.fillStyle = dark ? '#181a2f' : '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      canvas.toBlob(async (blob) => {
        if (!blob) return;
        if (mode === 'copy') {
          try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            setStatusMsg('Đã sao chép ảnh! Dán thẳng (Ctrl+V) vào PowerPoint, Zalo hoặc đề thi.');
          } catch {
            download(URL.createObjectURL(blob), 'hinh-ve-3d-toan11.png');
            setStatusMsg('Trình duyệt chặn copy trực tiếp nên đã tải file PNG thay thế.');
          }
        } else {
          download(URL.createObjectURL(blob), 'hinh-ve-3d-toan11-trong-suot.png');
          setStatusMsg('Đã tải PNG nền trong suốt.');
        }
      }, 'image/png');
    };
    img.src = url;
  }

  // Dihedral angle summary if >= 2 planes exist
  const dihedralSummary = useMemo(() => {
    if (activePlanes.length < 2) return null;
    const p1 = activePlanes[activePlanes.length - 2];
    const p2 = activePlanes[activePlanes.length - 1];
    const a1 = p1.pointIds.map((id) => scene.points[id]) as [Vec3, Vec3, Vec3];
    const a2 = p2.pointIds.map((id) => scene.points[id]) as [Vec3, Vec3, Vec3];
    if (a1.some((v) => !v) || a2.some((v) => !v)) return null;
    const deg = measureAngleBetweenPlanesDeg(a1, a2);
    return `∠(${p1.name}, ${p2.name}) ≈ ${fmtNum(deg)}°`;
  }, [activePlanes, scene.points]);

  // Project helpers
  const project = (p: Vec3) => {
    if (!frame) return { x: 0, y: 0 };
    const v = new Vector3(...p).project(frame.camera);
    return { x: ((1 + v.x) * frame.w) / 2, y: ((1 - v.y) * frame.h) / 2 };
  };

  const cameraDirToEye: Vec3 = frame
    ? frame.camera.getWorldDirection(new Vector3()).negate().toArray()
    : [0.4, 0.3, 0.8];

  const activeSolids = scene.solids.filter((s) => s.step <= effectiveStep);
  const activeSegments = scene.segments.filter((s) => s.step <= effectiveStep);
  const activeMeasurements = scene.measurements.filter((m) => m.step <= effectiveStep);

  const visibleVertexIds = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeSolids) for (const f of s.faces) for (const id of f.vertexIds) set.add(id);
    for (const s of activeSegments) {
      set.add(s.from);
      set.add(s.to);
    }
    for (const p of activePlanes) for (const id of p.pointIds) set.add(id);
    // Include standalone points created directly
    for (const id of Object.keys(scene.points)) set.add(id);
    return Array.from(set).filter((id) => Boolean(scene.points[id]));
  }, [activeSolids, activeSegments, activePlanes, scene.points]);

  const edgeInk = dark ? '#c5bcff' : '#4338ca';
  const hiddenInk = dark ? '#9c92d8' : '#7c6bd6';
  const gridInk = dark ? 'rgba(180,175,235,0.16)' : 'rgba(100,116,139,0.18)';
  const labelInk = dark ? '#f1f5f9' : '#0f172a';
  const currentToolDef = TOOL_LIST.find((t) => t.id === tool)!;

  return (
    <div className="flex flex-col gap-2 h-full w-full p-2 sm:p-3">
      {/* Thanh chuyển 2D / 3D + Tạo khối từ đáy */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/90 px-3 py-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={onSwitch2D}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:border-indigo-500 cursor-pointer"
          >
            ← 2D Phẳng
          </button>
          <span className="rounded-lg bg-indigo-600 px-2.5 py-1.5 font-bold text-white">3D Thật</span>

          <select
            value={basePreset}
            onChange={(e) => setBasePreset(e.target.value as BasePreset)}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-semibold text-slate-800"
            title="Chọn hình đáy mẫu"
          >
            <option value="parallelogram">Đáy bình hành</option>
            <option value="square">Đáy vuông</option>
            <option value="triangle">Đáy tam giác</option>
            <option value="trapezoid">Đáy hình thang</option>
            <option value="circle">Đáy đường tròn</option>
          </select>

          <button
            type="button"
            onClick={() => buildFromBase('pyramid_sa', false)}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
          >
            Chóp SA⊥
          </button>
          <button
            type="button"
            onClick={() => buildFromBase('pyramid_so', false)}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
          >
            Chóp SO⊥
          </button>
          <button
            type="button"
            onClick={() => buildFromBase(basePreset === 'circle' ? 'cylinder' : 'prism', false)}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
          >
            {basePreset === 'circle' ? 'Hình trụ' : 'Lăng trụ'}
          </button>
          {basePreset === 'circle' && (
            <button
              type="button"
              onClick={() => buildFromBase('cone', false)}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
            >
              Hình nón
            </button>
          )}
          <button
            type="button"
            onClick={() => buildFromBase('pyramid_sa', true)}
            className="rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700 cursor-pointer"
            title="Lấy hình đáy vừa vẽ trên Bảng 2D dựng thành khối 3D"
          >
            Từ nét 2D → 3D
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <label className="inline-flex items-center gap-1 text-slate-700">
            <span>Cao h:</span>
            <input
              type="range"
              min="1.5"
              max="5"
              step="0.2"
              value={extrudeHeight}
              onChange={(e) => setExtrudeHeight(Number(e.target.value))}
              className="w-16 accent-indigo-600"
            />
            <span className="font-mono w-6">{fmtNum(extrudeHeight)}</span>
          </label>
          <button type="button" onClick={undo} disabled={!past.length} title="Hoàn tác" className="rounded border border-slate-300 bg-white p-1.5 disabled:opacity-40 cursor-pointer">
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={redo} disabled={!future.length} title="Làm lại" className="rounded border border-slate-300 bg-white p-1.5 disabled:opacity-40 cursor-pointer">
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => commit(createEmptySpatialScene(), 'Đã xóa trắng bảng 3D.')}
            title="Xóa hết"
            className="rounded border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Thanh thao tác khi đang chọn cạnh (đổi màu, nét đứt, chia tỉ lệ, ẩn/xóa) */}
      {selectedEdge && scene.points[selectedEdge.from] && scene.points[selectedEdge.to] && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2 text-xs text-slate-900 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-orange-700">
              Cạnh {selectedEdge.from}{selectedEdge.to}
            </span>
            <span className="rounded bg-white px-1.5 py-0.5 border border-orange-200 font-mono text-[11px]">
              dài = {fmtNum(measureDistance(scene.points[selectedEdge.from], scene.points[selectedEdge.to]))}
            </span>
            <div className="flex items-center gap-1">
              {['#4338ca', '#e11d48', '#059669', '#ea580c'].map((c) => (
                <button
                  key={c}
                  type="button"
                  title="Đổi màu cạnh"
                  onClick={() => styleSelectedEdge({ color: c })}
                  className="h-5 w-5 rounded-full border border-white ring-1 ring-slate-300 cursor-pointer"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const curDashed = selectedEdge.segId
                  ? Boolean(scene.segments.find((s) => s.id === selectedEdge.segId)?.dashed)
                  : Boolean(scene.edgeStyles?.[selectedEdge.key]?.dashed);
                styleSelectedEdge({ dashed: !curDashed });
              }}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 font-semibold hover:border-indigo-500 cursor-pointer"
            >
              Đứt / Liền
            </button>
            <button
              type="button"
              onClick={() => divideSelectedEdge(0.5)}
              className="rounded-md border border-indigo-200 bg-white px-2 py-1 font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
            >
              Trung điểm 1/2
            </button>
            <button
              type="button"
              onClick={() => divideSelectedEdge(1 / 3)}
              className="rounded-md border border-indigo-200 bg-white px-2 py-1 font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
            >
              Chia 1/3
            </button>
            <button
              type="button"
              onClick={() => styleSelectedEdge({ hidden: true })}
              className="rounded-md border border-rose-200 bg-white px-2 py-1 font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              {selectedEdge.segId ? 'Xóa đoạn' : 'Ẩn cạnh'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSelectedEdge(null)}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Chỉ dẫn trực quan số đỉnh cần chọn (nằm riêng phía trên, KHÔNG che hình 3D) */}
      {tool !== 'orbit' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs text-indigo-950 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-indigo-700">{currentToolDef.label}:</span>
            {currentToolDef.need > 0 ? (
              <>
                <span className="font-medium">
                  Bước {picked.length + 1}/{currentToolDef.need}:{' '}
                  <strong>{currentToolDef.steps?.[picked.length] ?? `Chọn đỉnh thứ ${picked.length + 1}`}</strong>
                </span>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  {Array.from({ length: currentToolDef.need }, (_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full ${
                        i < picked.length
                          ? 'bg-emerald-500'
                          : i === picked.length
                            ? 'bg-indigo-600 ring-2 ring-indigo-300'
                            : 'bg-slate-300'
                      }`}
                    />
                  ))}
                </span>
                {picked.length > 0 && (
                  <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-orange-600 border border-orange-200">
                    {picked.join(' → ')}
                  </span>
                )}
              </>
            ) : (
              <span className="font-medium">{currentToolDef.hint}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setPicked([]);
              setTool('orbit');
            }}
            className="rounded-md bg-white border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-rose-400 hover:text-rose-700 cursor-pointer shrink-0"
          >
            Xong / Hủy
          </button>
        </div>
      )}

      {/* Khung vẽ Three.js + SVG vector */}
      <div
        ref={hostRef}
        onPointerDownCapture={(ev) => {
          if (!ev.isPrimary || ev.button !== 0) {
            dragStartRef.current = null;
            return;
          }
          const targetEl = ev.target as Element | null;
          if (targetEl?.closest('[data-ui-control="true"]')) {
            dragStartRef.current = null;
            return;
          }
          const vertexId = targetEl?.closest('[data-vertex]')?.getAttribute('data-vertex') ?? null;
          const edgeEl = !vertexId ? targetEl?.closest('[data-edge-key]') : null;
          const edge = edgeEl
            ? {
                key: edgeEl.getAttribute('data-edge-key')!,
                from: edgeEl.getAttribute('data-edge-from')!,
                to: edgeEl.getAttribute('data-edge-to')!,
                segId: edgeEl.getAttribute('data-edge-seg-id') || undefined,
              }
            : null;
          dragStartRef.current = { x: ev.clientX, y: ev.clientY, vertexId, edge };
        }}
        onPointerUpCapture={(ev) => {
          const start = dragStartRef.current;
          dragStartRef.current = null;
          if (!start) return;
          const moved = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
          if (moved >= 7) return; // Đây là kéo xoay 3D, không phải bấm chọn đỉnh
          if (start.vertexId && tool !== 'orbit' && tool !== 'point') {
            handlePickPoint(start.vertexId);
          } else if (start.edge) {
            handlePickEdge(start.edge);
          } else if (tool === 'point') {
            placePointAtClientXY(ev.clientX, ev.clientY);
          } else if (tool === 'orbit') {
            setSelectedEdge(null);
          }
        }}
        onPointerCancel={() => {
          dragStartRef.current = null;
        }}
        className={`relative flex-1 min-h-[380px] rounded-xl border overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing ${
          dark ? 'bg-[#17192d] border-indigo-900/60' : 'bg-white border-slate-200'
        }`}
      >
        {/* Góc nhìn & Tùy chọn nổi góc trên */}
        <div
          data-ui-control="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute left-2.5 top-2.5 z-10 flex flex-wrap gap-1 text-[11px] font-semibold"
        >
          {([
            ['textbook', 'Góc SGK'],
            ['front', 'Chính diện'],
            ['side', 'Nhìn cạnh'],
            ['top', 'Từ trên'],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setViewPreset(k)}
              className={`rounded-md border px-2 py-1 cursor-pointer ${
                viewPreset === k
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : dark
                    ? 'border-indigo-800 bg-slate-900/80 text-slate-200'
                    : 'border-slate-300 bg-white/90 text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`rounded-md border px-2 py-1 cursor-pointer ${showGrid ? 'border-slate-400 bg-slate-100 text-slate-900' : 'border-slate-300 bg-white/80 text-slate-500'}`}
          >
            Lưới
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`rounded-md border px-2 py-1 cursor-pointer ${showLabels ? 'border-slate-400 bg-slate-100 text-slate-900' : 'border-slate-300 bg-white/80 text-slate-500'}`}
          >
            Nhãn
          </button>
        </div>

        {/* Nút xuất ảnh & Zoom góc phải */}
        <div
          data-ui-control="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-2.5 top-2.5 z-10 flex flex-wrap gap-1 text-[11px] font-semibold"
        >
          <button
            type="button"
            onClick={() => void exportImage('copy')}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            title="Sao chép ảnh dán ngay vào PowerPoint / Zalo / đề thi"
          >
            <ClipboardCopy className="h-3.5 w-3.5" /> Chép ảnh
          </button>
          <button
            type="button"
            onClick={() => void exportImage('svg')}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white/90 px-2 py-1 text-slate-700 hover:border-indigo-500 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> SVG
          </button>
          <button
            type="button"
            onClick={() => void exportImage('png')}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white/90 px-2 py-1 text-slate-700 hover:border-indigo-500 cursor-pointer"
          >
            <ImageIcon className="h-3.5 w-3.5" /> PNG
          </button>
          <button
            type="button"
            onClick={() => {
              if (!controlsRef.current || !cameraRef.current) return;
              cameraRef.current.zoom = Math.min(4.5, cameraRef.current.zoom * 1.2);
              cameraRef.current.updateProjectionMatrix();
              controlsRef.current.update();
            }}
            className="rounded-md border border-slate-300 bg-white/90 p-1 text-slate-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!controlsRef.current || !cameraRef.current) return;
              cameraRef.current.zoom = Math.max(0.4, cameraRef.current.zoom / 1.2);
              cameraRef.current.updateProjectionMatrix();
              controlsRef.current.update();
            }}
            className="rounded-md border border-slate-300 bg-white/90 p-1 text-slate-700 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Bảng số đo nổi góc dưới trái */}
        {(activeMeasurements.length > 0 || dihedralSummary) && (
          <div className="absolute left-2.5 bottom-2.5 z-10 rounded-lg border border-slate-200 bg-white/92 backdrop-blur-xs px-3 py-2 text-[11px] space-y-0.5 text-slate-800 shadow-xs">
            {dihedralSummary && <div className="font-bold text-indigo-700">{dihedralSummary}</div>}
            {activeMeasurements.map((m) => (
              <div key={m.id}>
                <span className="font-semibold">{m.label}:</span> {m.valueText}
              </div>
            ))}
          </div>
        )}

        {/* Mẹo xoay nhanh góc dưới phải */}
        <div
          data-ui-control="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 rounded-md bg-white/85 px-2 py-1 text-[11px] font-medium text-slate-600 border border-slate-200/80"
        >
          Kéo khoảng trống để xoay 3D · Cuộn để phóng to
        </div>

        {/* SVG Render Engine */}
        {frame && (
          <svg
            ref={svgRef}
            width={frame.w}
            height={frame.h}
            viewBox={`0 0 ${frame.w} ${frame.h}`}
            className="block w-full h-full"
          >
            {/* Lưới sàn y = 0 */}
            {showGrid &&
              Array.from({ length: 13 }, (_, i) => i - 6).map((v) => {
                const a = project([v * 0.6, planeHeight, -3.6]);
                const b = project([v * 0.6, planeHeight, 3.6]);
                const c = project([-3.6, planeHeight, v * 0.6]);
                const d = project([3.6, planeHeight, v * 0.6]);
                return (
                  <g key={`g-${v}`} stroke={gridInk} strokeWidth={v === 0 ? 1.4 : 0.9}>
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                    <line x1={c.x} y1={c.y} x2={d.x} y2={d.y} />
                  </g>
                );
              })}

            {/* Mặt khối 3D bán trong suốt */}
            {activeSolids.map((solid) => {
              const outFaces = ensureOutwardFaces(scene.points, solid.faces);
              return outFaces.map((f, fi) => {
                const pts = f.vertexIds.map((id) => scene.points[id]).filter(Boolean);
                if (pts.length < 3) return null;
                const d = pts.map((p) => {
                  const s = project(p);
                  return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
                });
                return (
                  <polygon
                    key={`${solid.id}-f-${fi}`}
                    points={d.join(' ')}
                    fill={dark ? 'rgba(129,140,248,0.12)' : 'rgba(99,102,241,0.08)'}
                    stroke="none"
                  />
                );
              });
            })}

            {/* Mặt phẳng tô màu */}
            {activePlanes.map((pl) => {
              const pts = pl.pointIds.map((id) => scene.points[id]);
              if (pts.some((p) => !p)) return null;
              const poly = pts.map((p) => {
                const s = project(p);
                return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
              });
              return (
                <polygon
                  key={pl.id}
                  points={poly.join(' ')}
                  fill={pl.color}
                  fillOpacity={0.22}
                  stroke={pl.color}
                  strokeWidth={1.6}
                />
              );
            })}

            {/* Giao tuyến tự động giữa 2 mặt phẳng */}
            {planeIntersections.map((line) => {
              const p1 = project(line.a);
              const p2 = project(line.b);
              return (
                <line
                  key={line.key}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#f97316"
                  strokeWidth={2.6}
                  strokeDasharray="6 4"
                />
              );
            })}

            {/* Thiết diện trượt song song */}
            {sliceOn &&
              activeSolids.map((solid) => {
                const normal: Vec3 = sliceDir === 'y' ? [0, 1, 0] : sliceDir === 'x' ? [1, 0, 0] : [0, 0, 1];
                const poly = computeSolidSlicePolygon(scene.points, solid, normal, sliceOffset);
                if (poly.length < 3) return null;
                return (
                  <polygon
                    key={`slice-${solid.id}`}
                    points={poly.map((p) => {
                      const s = project(p);
                      return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
                    }).join(' ')}
                    fill="#f59e0b"
                    fillOpacity={0.34}
                    stroke="#ea580c"
                    strokeWidth={2.5}
                  />
                );
              })}

            {/* Cạnh khối 3D tự động phân biệt nét liền / nét đứt khuất + vùng bấm chọn cạnh */}
            {activeSolids.map((solid) => {
              const visMap = computeSpatialEdgeVisibility(scene.points, solid, cameraDirToEye);
              const isCurved = solid.kind === 'cylinder' || solid.kind === 'cone';
              return solid.edges.map((edge, ei) => {
                const pa = scene.points[edge.from];
                const pb = scene.points[edge.to];
                if (!pa || !pb) return null;
                const key = edgeStyleKey(edge.from, edge.to);
                const override = scene.edgeStyles?.[key];
                if (override?.hidden) return null;
                const seen = override?.dashed !== undefined ? !override.dashed : (visMap.get(key) ?? true);
                const isSelected = !selectedEdge?.segId && selectedEdge?.key === key;
                const isSideGen = isCurved && (edge.from.startsWith('C') && (edge.to.startsWith('D') || edge.to === 'S'));
                const p1 = project(pa);
                const p2 = project(pb);
                const strokeColor = isSelected ? '#f97316' : (override?.color ?? (seen ? edgeInk : hiddenInk));
                return (
                  <g
                    key={`${solid.id}-e-${ei}`}
                    data-edge-key={!isSideGen ? key : undefined}
                    data-edge-from={!isSideGen ? edge.from : undefined}
                    data-edge-to={!isSideGen ? edge.to : undefined}
                    className={!isSideGen ? 'cursor-pointer' : undefined}
                  >
                    {!isSideGen && (
                      <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="transparent" strokeWidth={14} />
                    )}
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 4 : isSideGen ? 0.9 : seen ? 2.2 : 1.7}
                      strokeDasharray={seen ? undefined : '6 5'}
                      opacity={isSideGen ? 0.25 : 1}
                    />
                  </g>
                );
              });
            })}

            {/* Các đoạn dựng thêm + ký hiệu góc vuông ┐ + vùng bấm chọn cạnh */}
            {activeSegments.map((seg) => {
              const pa = scene.points[seg.from];
              const pb = scene.points[seg.to];
              if (!pa || !pb) return null;
              const p1 = project(pa);
              const p2 = project(pb);
              const key = edgeStyleKey(seg.from, seg.to);
              const isSelected = selectedEdge?.segId === seg.id;
              let raPath: string | null = null;
              if (seg.rightAngle) {
                const pv = scene.points[seg.rightAngle.vertex];
                const pA = scene.points[seg.rightAngle.a];
                const pB = scene.points[seg.rightAngle.b];
                if (pv && pA && pB) {
                  const u = vecScale(vecNormalize(vecSub(pA, pv)), 0.2);
                  const w = vecScale(vecNormalize(vecSub(pB, pv)), 0.2);
                  const s1 = project(vecAdd(pv, u));
                  const s2 = project(vecAdd(vecAdd(pv, u), w));
                  const s3 = project(vecAdd(pv, w));
                  raPath = `${s1.x},${s1.y} ${s2.x},${s2.y} ${s3.x},${s3.y}`;
                }
              }
              return (
                <g
                  key={seg.id}
                  data-edge-key={key}
                  data-edge-from={seg.from}
                  data-edge-to={seg.to}
                  data-edge-seg-id={seg.id}
                  className="cursor-pointer"
                >
                  <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="transparent" strokeWidth={14} />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={isSelected ? '#f97316' : seg.color}
                    strokeWidth={isSelected ? 4 : 2.3}
                    strokeDasharray={seg.dashed ? '6 4' : undefined}
                  />
                  {raPath && <polyline points={raPath} fill="none" stroke={seg.color} strokeWidth={1.6} />}
                </g>
              );
            })}

            {/* Giao điểm đường – mặt */}
            {piercingPoints.map((pt) => {
              const s = project(pt.pos);
              return <circle key={pt.key} cx={s.x} cy={s.y} r={5} fill="#f97316" stroke="#ffffff" strokeWidth={1.5} />;
            })}

            {/* Điểm đỉnh & bắt chọn tương tác */}
            {visibleVertexIds.map((id) => {
              const p = scene.points[id];
              const s = project(p);
              const isPicked = picked.includes(id);
              const hideCurvedLabel =
                (id.startsWith('C') || id.startsWith('D')) &&
                id.length > 1 &&
                /^\d+$/.test(id.slice(1));
              return (
                <g
                  key={id}
                  data-vertex={id}
                  className={tool !== 'orbit' && tool !== 'point' ? 'cursor-pointer' : ''}
                >
                  <circle cx={s.x} cy={s.y} r={16} fill="transparent" />
                  {isPicked && (
                    <circle cx={s.x} cy={s.y} r={10} fill="none" stroke="#f97316" strokeWidth={2} strokeDasharray="3 2" />
                  )}
                  <circle
                    cx={s.x}
                    cy={s.y}
                    r={isPicked ? 6.2 : hideCurvedLabel ? 2.2 : 4}
                    fill={isPicked ? '#f97316' : hideCurvedLabel ? edgeInk : '#e11d48'}
                    stroke={dark ? '#17192d' : '#ffffff'}
                    strokeWidth={1.6}
                  />
                  {showLabels && !hideCurvedLabel && (
                    <text
                      x={s.x + 8}
                      y={s.y - 7}
                      fontSize="13.5"
                      fontWeight="700"
                      fontStyle="italic"
                      fill={labelInk}
                      stroke={dark ? '#17192d' : '#ffffff'}
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {id}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Thanh công cụ dựng hình 3D + Mặt cắt + Từng bước giảng */}
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 space-y-2 shadow-xs text-xs">
        <div className="flex flex-wrap items-center gap-1">
          {TOOL_LIST.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                title={t.need > 0 ? `${t.hint} (chọn ${t.need} đỉnh)` : t.hint}
                onClick={() => {
                  setTool(t.id);
                  setPicked([]);
                  setStatusMsg(t.need > 0 ? `${t.label} — cần chọn ${t.need} đỉnh: ${t.hint}` : t.hint);
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 font-semibold transition-colors cursor-pointer ${
                  tool === t.id
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                {t.need > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0 text-[10px] font-bold leading-4 ${
                      tool === t.id ? 'bg-white/25 text-white' : 'bg-indigo-100 text-indigo-800'
                    }`}
                  >
                    {t.need}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
          {/* Thiết diện trượt song song */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSliceOn((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold cursor-pointer ${
                sliceOn ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" /> Thiết diện
            </button>
            {sliceOn && (
              <>
                <select
                  value={sliceDir}
                  onChange={(e) => setSliceDir(e.target.value as 'y' | 'x' | 'z')}
                  className="rounded border border-slate-300 px-1.5 py-0.5 text-xs"
                >
                  <option value="y">Cắt ngang</option>
                  <option value="x">Cắt dọc X</option>
                  <option value="z">Cắt dọc Z</option>
                </select>
                <input
                  type="range"
                  min="0.08"
                  max="0.92"
                  step="0.02"
                  value={sliceOffset}
                  onChange={(e) => setSliceOffset(Number(e.target.value))}
                  className="w-24 accent-amber-500"
                />
              </>
            )}

            {tool === 'point' && (
              <label className="inline-flex items-center gap-1 text-slate-700">
                <span>Cao độ y:</span>
                <input
                  type="range"
                  min="0"
                  max="4"
                  step="0.5"
                  value={planeHeight}
                  onChange={(e) => setPlaneHeight(Number(e.target.value))}
                  className="w-16 accent-indigo-600"
                />
                <span className="font-mono">{fmtNum(planeHeight)}</span>
              </label>
            )}
          </div>

          {/* Điều khiển từng bước giảng */}
          <div className="flex items-center gap-1">
            <span className="font-semibold text-slate-600 mr-1">
              Bước {effectiveStep}/{maxStep}:
            </span>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setCurrentStep((s) => Math.max(1, Math.min(s, maxStep) - 1));
              }}
              className="rounded border border-slate-300 bg-white p-1 hover:border-indigo-500 cursor-pointer"
              title="Lùi bước"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (playing) setPlaying(false);
                else {
                  if (effectiveStep >= maxStep) setCurrentStep(1);
                  setPlaying(true);
                }
              }}
              className="rounded border border-indigo-300 bg-indigo-50 p-1 text-indigo-700 cursor-pointer"
              title={playing ? 'Tạm dừng' : 'Phát từng bước'}
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setCurrentStep((s) => Math.min(maxStep, s + 1));
              }}
              className="rounded border border-slate-300 bg-white p-1 hover:border-indigo-500 cursor-pointer"
              title="Bước tiếp theo"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setCurrentStep(999);
              }}
              className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700 hover:border-indigo-500 cursor-pointer"
            >
              Hiện hết
            </button>
          </div>
        </div>

        <p className="text-[11px] text-slate-600">
          {picked.length > 0
            ? `Đang chọn (${picked.length}/${currentToolDef.need}): ${picked.join(' → ')}`
            : statusMsg || currentToolDef.hint}
        </p>
      </div>
    </div>
  );
}
