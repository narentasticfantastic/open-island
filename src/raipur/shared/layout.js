// Raipur: same names as src/shared/layout.js. Metres; x east, z south, 0,0 = Ghadi Chowk; the ground is flat at y = 0.
export { rng, clamp, smooth, lerp, vnoise, fbm, ridged, sampleSpline } from '../../shared/layout.js?base';
export const SIZE = 16384, N = 2049, CELL = SIZE/(N-1), HALF = SIZE/2;
export const CITY = { x0: -4740, z0: -1660, x1: 2350, z1: 3060, h: 0, pad: 60, pitch: 100, nx: 1, nz: 1, half: 8, walk: 5 };
export const START = [60, 8], STRIP = { x: 0, z: 0, len: 0, w: 0, ang: 0 }, ROADS = [];
export const inCity = () => true;
