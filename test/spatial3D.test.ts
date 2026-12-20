import { describe, expect, it } from 'vitest';
import {
  computePlaneIntersectionLine,
  computeSolidSlicePolygon,
  computeSpatialEdgeVisibility,
  createBasePreset,
  extractBaseFromSketch2D,
  extrudeBaseToSolid,
  intersectSegmentWithPlane,
  measureAngleBetweenLinesDeg,
  measureAngleBetweenPlanesDeg,
  measureDistPointToPlane,
  measureDistance,
  parallelEndpointsThroughPoint,
  perpendicularFootLine,
  perpendicularFootPlane,
} from '../src/geometry/spatial3D';

describe('spatial3D geometry engine', () => {
  it('extrudes a square base into a pyramid with SA perpendicular to base', () => {
    const base = createBasePreset('square');
    const built = extrudeBaseToSolid(base, 'pyramid_sa', 3);
    expect(built.points.S).toEqual([-1.5, 3, 1.5]);
    expect(built.solid.faces.length).toBe(5);
    expect(built.solid.edges.length).toBe(8);
    expect(built.segments.some((s) => s.rightAngle?.vertex === 'A')).toBe(true);
  });

  it('computes hidden-line dashed edge visibility for a cube-like prism', () => {
    const base = createBasePreset('square');
    const built = extrudeBaseToSolid(base, 'prism', 3);
    // Eye at front-top-right: some edges visible, back-bottom edges hidden
    const vis = computeSpatialEdgeVisibility(built.points, built.solid, [0.5, 0.5, 1]);
    const vals = Array.from(vis.values());
    expect(vals.some((v) => v === true)).toBe(true);
    expect(vals.some((v) => v === false)).toBe(true);
  });

  it('finds exact intersection line between two non-parallel planes', () => {
    const line = computePlaneIntersectionLine(
      [
        [0, 0, 0],
        [1, 0, 0],
        [0, 0, 1],
      ], // y = 0
      [
        [0, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ], // x = 0
      2
    );
    expect(line).not.toBeNull();
    // Both endpoints must lie on x = 0, y = 0 (z-axis)
    expect(Math.abs(line![0][0])).toBeLessThan(1e-5);
    expect(Math.abs(line![0][1])).toBeLessThan(1e-5);
    expect(Math.abs(line![1][0])).toBeLessThan(1e-5);
    expect(Math.abs(line![1][1])).toBeLessThan(1e-5);
  });

  it('finds segment-plane piercing point', () => {
    const hit = intersectSegmentWithPlane(
      [0, -2, 0],
      [0, 2, 0],
      [
        [-1, 0, -1],
        [1, 0, -1],
        [0, 0, 1],
      ]
    );
    expect(hit).not.toBeNull();
    expect(Math.abs(hit![1])).toBeLessThan(1e-5);
  });

  it('computes horizontal cross-section slice through a square pyramid', () => {
    const base = createBasePreset('square');
    const built = extrudeBaseToSolid(base, 'pyramid_so', 4);
    const slice = computeSolidSlicePolygon(built.points, built.solid, [0, 1, 0], 0.5);
    expect(slice.length).toBe(4);
    for (const p of slice) {
      expect(Math.abs(p[1] - 2)).toBeLessThan(1e-3);
    }
  });

  it('measures distance, angles, perpendicular feet, and parallel segment accurately', () => {
    expect(measureDistance([0, 0, 0], [3, 4, 0])).toBeCloseTo(5, 5);
    expect(measureAngleBetweenLinesDeg([0, 0, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0])).toBeCloseTo(90, 4);
    expect(
      measureAngleBetweenPlanesDeg(
        [
          [0, 0, 0],
          [1, 0, 0],
          [0, 0, 1],
        ],
        [
          [0, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ]
      )
    ).toBeCloseTo(90, 4);
    expect(
      measureDistPointToPlane([2, 5, -3], [
        [0, 0, 0],
        [1, 0, 0],
        [0, 0, 1],
      ])
    ).toBeCloseTo(5, 4);

    const fl = perpendicularFootLine([2, 3, 0], [0, 0, 0], [10, 0, 0]);
    expect(fl).toEqual([2, 0, 0]);
    const fp = perpendicularFootPlane([1, 4, -2], [0, 0, 0], [1, 0, 0], [0, 0, 1]);
    expect(fp![1]).toBeCloseTo(0, 5);

    const par = parallelEndpointsThroughPoint([0, 2, 0], [0, 0, 0], [1, 0, 0], 2);
    expect(par![0]).toEqual([-2, 2, 0]);
    expect(par![1]).toEqual([2, 2, 0]);
  });

  it('extracts a normalized 2D base polygon from sketch shapes', () => {
    const res = extractBaseFromSketch2D([
      {
        id: 'poly-1',
        kind: 'polygon',
        shapeName: 'Tam giác',
        color: '#000',
        dashed: false,
        points: [
          { x: 100, y: 100 },
          { x: 200, y: 100 },
          { x: 150, y: 200 },
        ],
      },
    ]);
    expect(res).not.toBeNull();
    expect(res!.isCircle).toBe(false);
    expect(res!.baseXZ.length).toBe(3);
  });
});
