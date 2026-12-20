import type { Vec3 } from './types';
import type { Shape } from './sketch';
import {
  vecAdd,
  vecCross,
  vecDot,
  vecLen,
  vecLerp,
  vecNormalize,
  vecScale,
  vecSub,
  projectPointToLine,
  projectPointToPlane,
} from './visibility';

export type ExtrudeKind =
  | 'pyramid_so'
  | 'pyramid_sa'
  | 'prism'
  | 'cylinder'
  | 'cone';

export interface SpatialFace {
  vertexIds: string[];
  color?: string;
}

export interface SpatialSolid {
  id: string;
  name: string;
  kind: ExtrudeKind;
  faces: SpatialFace[];
  edges: { from: string; to: string; faceIndices: number[] }[];
  step: number;
}

export interface SpatialSegment {
  id: string;
  from: string;
  to: string;
  color: string;
  dashed?: boolean;
  label?: string;
  rightAngle?: { vertex: string; a: string; b: string };
  step: number;
}

export interface SpatialPlane {
  id: string;
  name: string;
  pointIds: [string, string, string];
  color: string;
  step: number;
}

export interface SpatialMeasurement {
  id: string;
  kind: 'length' | 'angle_lines' | 'angle_line_plane' | 'angle_planes' | 'dist_point_plane';
  label: string;
  valueText: string;
  anchorIds: string[];
  step: number;
}

export interface SpatialScene {
  points: Record<string, Vec3>;
  solids: SpatialSolid[];
  segments: SpatialSegment[];
  planes: SpatialPlane[];
  measurements: SpatialMeasurement[];
  edgeStyles?: Record<string, { color?: string; dashed?: boolean; hidden?: boolean }>;
}

export function edgeStyleKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

const LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const EPS = 1e-6;

export function nextPointLabel(existing: Record<string, Vec3>, preferred?: string): string {
  if (preferred && !existing[preferred]) return preferred;
  const order = ['S', 'M', 'N', 'P', 'Q', 'I', 'H', 'K', 'O', 'E', 'F', 'G', ...LABELS.split('')];
  for (const ch of order) {
    if (!existing[ch]) return ch;
  }
  let idx = 1;
  while (existing[`P${idx}`]) idx++;
  return `P${idx}`;
}

export function createEmptySpatialScene(): SpatialScene {
  return { points: {}, solids: [], segments: [], planes: [], measurements: [] };
}

/** Tính pháp tuyến hướng ra ngoài cho mặt đa giác (dùng tâm khối để đảm bảo hướng đúng) */
export function ensureOutwardFaces(points: Record<string, Vec3>, faces: SpatialFace[]): SpatialFace[] {
  const allPts = new Set<string>();
  for (const f of faces) for (const id of f.vertexIds) allPts.add(id);
  let centroid: Vec3 = [0, 0, 0];
  let count = 0;
  for (const id of allPts) {
    const p = points[id];
    if (!p) continue;
    centroid = vecAdd(centroid, p);
    count++;
  }
  if (count > 0) centroid = vecScale(centroid, 1 / count);

  return faces.map((f) => {
    const pts = f.vertexIds.map((id) => points[id]).filter(Boolean);
    if (pts.length < 3) return f;
    const n = vecCross(vecSub(pts[1], pts[0]), vecSub(pts[2], pts[0]));
    let fc: Vec3 = [0, 0, 0];
    for (const p of pts) fc = vecAdd(fc, p);
    fc = vecScale(fc, 1 / pts.length);
    if (vecDot(n, vecSub(fc, centroid)) < 0) {
      return { ...f, vertexIds: [...f.vertexIds].reverse() };
    }
    return f;
  });
}

function buildEdgesFromFaces(faces: SpatialFace[]) {
  const map = new Map<string, { from: string; to: string; faceIndices: number[] }>();
  faces.forEach((f, fi) => {
    const ids = f.vertexIds;
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i];
      const b = ids[(i + 1) % ids.length];
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      const existing = map.get(key);
      if (existing) {
        if (!existing.faceIndices.includes(fi)) existing.faceIndices.push(fi);
      } else {
        map.set(key, { from: a, to: b, faceIndices: [fi] });
      }
    }
  });
  return Array.from(map.values());
}

/** Tính cạnh thấy / khuất (nét đứt) của khối 3D theo hướng nhìn camera */
export function computeSpatialEdgeVisibility(
  points: Record<string, Vec3>,
  solid: SpatialSolid,
  cameraDirToEye: Vec3
): Map<string, boolean> {
  const faceVisible = solid.faces.map((f) => {
    const pts = f.vertexIds.map((id) => points[id]).filter(Boolean);
    if (pts.length < 3) return true;
    const n = vecNormalize(vecCross(vecSub(pts[1], pts[0]), vecSub(pts[2], pts[0])));
    return vecDot(n, cameraDirToEye) > 1e-4;
  });

  const vis = new Map<string, boolean>();
  for (const edge of solid.edges) {
    const key = edge.from < edge.to ? `${edge.from}|${edge.to}` : `${edge.to}|${edge.from}`;
    const isVisible = edge.faceIndices.some((fi) => faceVisible[fi]);
    vis.set(key, isVisible);
  }
  return vis;
}

/** Tạo danh sách điểm đáy chuẩn trên mặt phẳng y = 0 */
export function createBasePreset(
  preset: 'triangle' | 'square' | 'parallelogram' | 'trapezoid' | 'circle'
): [number, number][] {
  switch (preset) {
    case 'triangle':
      return [
        [-1.8, -1.2],
        [1.8, -1.2],
        [0, 1.6],
      ];
    case 'square':
      return [
        [-1.5, 1.5],
        [1.5, 1.5],
        [1.5, -1.5],
        [-1.5, -1.5],
      ];
    case 'parallelogram':
      return [
        [-2.0, 1.1],
        [1.0, 1.1],
        [2.0, -1.1],
        [-1.0, -1.1],
      ];
    case 'trapezoid':
      return [
        [-1.9, 1.2],
        [1.9, 1.2],
        [1.0, -1.2],
        [-1.0, -1.2],
      ];
    case 'circle': {
      const n = 16;
      return Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return [Number((Math.cos(a) * 1.5).toFixed(3)), Number((Math.sin(a) * 1.5).toFixed(3))];
      });
    }
  }
}

/** Đẩy đáy 2D (mặt phẳng xz, y=0) thành khối 3D thật (Chóp, Chóp SA⊥đáy, Lăng trụ, Trụ, Nón) */
export function extrudeBaseToSolid(
  baseXZ: [number, number][],
  kind: ExtrudeKind,
  height: number,
  step = 1
): { points: Record<string, Vec3>; solid: SpatialSolid; segments: SpatialSegment[] } {
  const h = Math.max(0.8, Math.min(6, height));
  const points: Record<string, Vec3> = {};
  const segments: SpatialSegment[] = [];
  const isCurved = kind === 'cylinder' || kind === 'cone';
  const baseIds: string[] = [];

  baseXZ.forEach(([x, z], i) => {
    const id = isCurved ? `C${i + 1}` : LABELS[i] ?? `A${i + 1}`;
    baseIds.push(id);
    points[id] = [x, 0, z];
  });

  // Tâm đáy
  let cx = 0;
  let cz = 0;
  for (const [x, z] of baseXZ) {
    cx += x;
    cz += z;
  }
  cx /= baseXZ.length;
  cz /= baseXZ.length;

  let faces: SpatialFace[] = [];
  let name = 'Khối 3D';

  if (kind === 'pyramid_so' || kind === 'pyramid_sa' || kind === 'cone') {
    const apexId = 'S';
    if (kind === 'pyramid_sa' && baseIds.length > 0) {
      const p0 = points[baseIds[0]];
      points[apexId] = [p0[0], h, p0[2]];
      name = `Chóp ${apexId}.${baseIds.join('')} (SA ⊥ đáy)`;
      // Đánh dấu góc vuông tại A
      if (baseIds.length >= 2) {
        segments.push({
          id: `ra-${Date.now()}`,
          from: apexId,
          to: baseIds[0],
          color: '#2563eb',
          rightAngle: { vertex: baseIds[0], a: apexId, b: baseIds[1] },
          step,
        });
      }
    } else {
      points[apexId] = [cx, h, cz];
      points['O'] = [cx, 0, cz];
      segments.push({
        id: `alt-${Date.now()}`,
        from: apexId,
        to: 'O',
        color: '#64748b',
        dashed: true,
        rightAngle: { vertex: 'O', a: apexId, b: baseIds[0] },
        step,
      });
      name = kind === 'cone' ? 'Hình nón' : `Chóp đều ${apexId}.${baseIds.join('')}`;
    }

    faces.push({ vertexIds: baseIds });
    for (let i = 0; i < baseIds.length; i++) {
      faces.push({ vertexIds: [apexId, baseIds[i], baseIds[(i + 1) % baseIds.length]] });
    }
  } else {
    // Lăng trụ / Hình trụ
    const topIds: string[] = [];
    baseIds.forEach((id, i) => {
      const topId = isCurved ? `D${i + 1}` : `${id}'`;
      topIds.push(topId);
      const p = points[id];
      points[topId] = [p[0], h, p[2]];
    });
    faces.push({ vertexIds: baseIds });
    faces.push({ vertexIds: topIds });
    for (let i = 0; i < baseIds.length; i++) {
      const next = (i + 1) % baseIds.length;
      faces.push({ vertexIds: [baseIds[i], baseIds[next], topIds[next], topIds[i]] });
    }
    name = kind === 'cylinder' ? 'Hình trụ' : `Lăng trụ ${baseIds.join('')}.${topIds.join('')}`;
  }

  faces = ensureOutwardFaces(points, faces);
  const solid: SpatialSolid = {
    id: `solid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    kind,
    faces,
    edges: buildEdgesFromFaces(faces),
    step,
  };

  return { points, solid, segments };
}

/** Chuyển hình 2D người dùng vừa vẽ trên Bảng vẽ sang đáy 2D chuẩn hóa quanh (0,0) */
export function extractBaseFromSketch2D(shapes: Shape[]): {
  baseXZ: [number, number][];
  isCircle: boolean;
} | null {
  const poly = shapes.find((s) => s.kind === 'polygon');
  if (poly && poly.kind === 'polygon' && poly.points.length >= 3) {
    return normalizeToUnitXZ(poly.points.map((p) => [p.x, p.y]), false);
  }
  const circle = shapes.find((s) => s.kind === 'circle');
  if (circle && circle.kind === 'circle') {
    return { baseXZ: createBasePreset('circle'), isCircle: true };
  }
  const lines = shapes.filter((s) => s.kind === 'line');
  if (lines.length >= 3) {
    const rawPts: [number, number][] = [];
    for (const l of lines) {
      if (l.kind !== 'line') continue;
      for (const p of [l.a, l.b]) {
        if (!rawPts.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 10)) {
          rawPts.push([p.x, p.y]);
        }
      }
    }
    if (rawPts.length >= 3) {
      // Sắp xếp quanh tâm để tạo đa giác không cắt chéo
      const cx = rawPts.reduce((s, p) => s + p[0], 0) / rawPts.length;
      const cy = rawPts.reduce((s, p) => s + p[1], 0) / rawPts.length;
      rawPts.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
      return normalizeToUnitXZ(rawPts, false);
    }
  }
  return null;
}

function normalizeToUnitXZ(pts: [number, number][], isCircle: boolean): { baseXZ: [number, number][]; isCircle: boolean } {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const maxR = Math.max(1, ...pts.map(([x, y]) => Math.hypot(x - cx, y - cy)));
  const scale = 1.9 / maxR;
  return {
    baseXZ: pts.map(([x, y]) => [Number(((x - cx) * scale).toFixed(3)), Number(((y - cy) * scale).toFixed(3))]),
    isCircle,
  };
}

/** Giao tuyến giữa 2 mặt phẳng (cắt gọn trong hộp bán kính boundRadius quanh gốc) */
export function computePlaneIntersectionLine(
  p1: [Vec3, Vec3, Vec3],
  p2: [Vec3, Vec3, Vec3],
  boundRadius = 3.2
): [Vec3, Vec3] | null {
  const n1 = vecNormalize(vecCross(vecSub(p1[1], p1[0]), vecSub(p1[2], p1[0])));
  const n2 = vecNormalize(vecCross(vecSub(p2[1], p2[0]), vecSub(p2[2], p2[0])));
  const dir = vecCross(n1, n2);
  const dLen = vecLen(dir);
  if (dLen < 1e-4) return null; // song song hoặc trùng

  const d1 = vecDot(n1, p1[0]);
  const d2 = vecDot(n2, p2[0]);
  const dNorm = vecNormalize(dir);

  // Tìm 1 điểm nằm trên giao tuyến bằng công thức giải tích 2×2
  const n1n2 = vecDot(n1, n2);
  const denom = 1 - n1n2 * n1n2;
  if (Math.abs(denom) < 1e-6) return null;
  const c1 = (d1 - d2 * n1n2) / denom;
  const c2 = (d2 - d1 * n1n2) / denom;
  const origin = vecAdd(vecScale(n1, c1), vecScale(n2, c2));

  return [
    vecAdd(origin, vecScale(dNorm, -boundRadius)),
    vecAdd(origin, vecScale(dNorm, boundRadius)),
  ];
}

/** Giao điểm giữa đoạn thẳng AB và mặt phẳng (P1, P2, P3) */
export function intersectSegmentWithPlane(
  a: Vec3,
  b: Vec3,
  plane: [Vec3, Vec3, Vec3]
): Vec3 | null {
  const n = vecCross(vecSub(plane[1], plane[0]), vecSub(plane[2], plane[0]));
  const ab = vecSub(b, a);
  const denom = vecDot(n, ab);
  if (Math.abs(denom) < 1e-6) return null;
  const t = vecDot(n, vecSub(plane[0], a)) / denom;
  if (t < -1e-4 || t > 1 + 1e-4) return null;
  return vecLerp(a, b, Math.max(0, Math.min(1, t)));
}

/** Cắt thiết diện đa giác của 1 khối 3D với mặt phẳng ngang / nghiêng */
export function computeSolidSlicePolygon(
  points: Record<string, Vec3>,
  solid: SpatialSolid,
  normal: Vec3,
  offsetRatio: number
): Vec3[] {
  const n = vecNormalize(normal);
  if (vecLen(n) < 1e-6) return [];

  let minD = Infinity;
  let maxD = -Infinity;
  const seen = new Set<string>();
  for (const f of solid.faces) {
    for (const id of f.vertexIds) {
      if (seen.has(id) || !points[id]) continue;
      seen.add(id);
      const d = vecDot(points[id], n);
      if (d < minD) minD = d;
      if (d > maxD) maxD = d;
    }
  }
  if (!Number.isFinite(minD) || maxD - minD < 1e-4) return [];

  const targetD = minD + (maxD - minD) * Math.max(0.03, Math.min(0.97, offsetRatio));
  const hits: Vec3[] = [];

  for (const edge of solid.edges) {
    const a = points[edge.from];
    const b = points[edge.to];
    if (!a || !b) continue;
    const da = vecDot(a, n) - targetD;
    const db = vecDot(b, n) - targetD;
    if (Math.abs(da) < 1e-5 && Math.abs(db) < 1e-5) {
      hits.push(a, b);
    } else if (da * db <= 0 && Math.abs(db - da) > 1e-6) {
      const t = -da / (db - da);
      const p = vecLerp(a, b, t);
      if (!hits.some((h) => vecLen(vecSub(h, p)) < 1e-3)) hits.push(p);
    }
  }

  if (hits.length < 3) return [];

  // Sắp xếp các đỉnh theo góc quay trong mặt phẳng cắt
  let center: Vec3 = [0, 0, 0];
  for (const p of hits) center = vecAdd(center, p);
  center = vecScale(center, 1 / hits.length);
  const up: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = vecNormalize(vecCross(n, up));
  const v = vecCross(n, u);

  return hits.sort((p1, p2) => {
    const d1 = vecSub(p1, center);
    const d2 = vecSub(p2, center);
    return Math.atan2(vecDot(d1, v), vecDot(d1, u)) - Math.atan2(vecDot(d2, v), vecDot(d2, u));
  });
}

/** Các phép đo Toán 11 chính xác */
export function measureDistance(a: Vec3, b: Vec3): number {
  return vecLen(vecSub(b, a));
}

export function measureAngleBetweenLinesDeg(a1: Vec3, a2: Vec3, b1: Vec3, b2: Vec3): number {
  const u = vecNormalize(vecSub(a2, a1));
  const v = vecNormalize(vecSub(b2, b1));
  const cos = Math.min(1, Math.abs(vecDot(u, v)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function measureAngleLinePlaneDeg(a: Vec3, b: Vec3, plane: [Vec3, Vec3, Vec3]): number {
  const u = vecNormalize(vecSub(b, a));
  const n = vecNormalize(vecCross(vecSub(plane[1], plane[0]), vecSub(plane[2], plane[0])));
  const sin = Math.min(1, Math.abs(vecDot(u, n)));
  return (Math.asin(sin) * 180) / Math.PI;
}

export function measureAngleBetweenPlanesDeg(p1: [Vec3, Vec3, Vec3], p2: [Vec3, Vec3, Vec3]): number {
  const n1 = vecNormalize(vecCross(vecSub(p1[1], p1[0]), vecSub(p1[2], p1[0])));
  const n2 = vecNormalize(vecCross(vecSub(p2[1], p2[0]), vecSub(p2[2], p2[0])));
  const cos = Math.min(1, Math.abs(vecDot(n1, n2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function measureDistPointToPlane(p: Vec3, plane: [Vec3, Vec3, Vec3]): number {
  const foot = projectPointToPlane(p, plane[0], plane[1], plane[2]);
  return vecLen(vecSub(p, foot));
}

export function perpendicularFootLine(p: Vec3, a: Vec3, b: Vec3): Vec3 | null {
  if (vecLen(vecSub(b, a)) < EPS) return null;
  return projectPointToLine(p, a, b);
}

export function perpendicularFootPlane(p: Vec3, a: Vec3, b: Vec3, c: Vec3): Vec3 | null {
  const n = vecCross(vecSub(b, a), vecSub(c, a));
  if (vecLen(n) < EPS) return null;
  return projectPointToPlane(p, a, b, c);
}

export function parallelEndpointsThroughPoint(p: Vec3, a: Vec3, b: Vec3, halfLength = 1.6): [Vec3, Vec3] | null {
  const dir = vecNormalize(vecSub(b, a));
  if (vecLen(dir) < EPS) return null;
  return [vecAdd(p, vecScale(dir, -halfLength)), vecAdd(p, vecScale(dir, halfLength))];
}

export function fmtNum(n: number): string {
  return Number(n.toFixed(2)).toString().replace('.', ',');
}
