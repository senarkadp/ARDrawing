import {
  centeredRectForRatio,
  fitContain,
  ratioFor,
  rotatedBounds,
  roundCrop,
} from '@/modules/imageProcessing/geometry';

describe('image geometry', () => {
  it('fits a box inside another (contain)', () => {
    expect(fitContain(400, 200, 100, 100)).toEqual({ width: 100, height: 50, scale: 0.25 });
  });

  it('centres an aspect-ratio crop', () => {
    const r = centeredRectForRatio(400, 200, 1);
    expect(r).toEqual({ originX: 100, originY: 0, width: 200, height: 200 });
  });

  it('uses the whole image for freeform crop', () => {
    expect(centeredRectForRatio(300, 100, null)).toEqual({ originX: 0, originY: 0, width: 300, height: 100 });
  });

  it('knows the A4 ratio', () => {
    expect(ratioFor('A4')).toBeCloseTo(210 / 297);
    expect(ratioFor('free')).toBeNull();
  });

  it('computes rotated bounds', () => {
    const b = rotatedBounds(100, 50, 90);
    expect(b.width).toBeCloseTo(50);
    expect(b.height).toBeCloseTo(100);
  });

  it('clamps crop rects to the image', () => {
    expect(roundCrop({ originX: -5, originY: 10.4, width: 500, height: 20.6 }, 100, 100)).toEqual({
      originX: 0,
      originY: 10,
      width: 100,
      height: 21,
    });
  });
});
