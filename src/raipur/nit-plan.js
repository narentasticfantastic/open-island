// NIT Raipur and its neighbours: where everything stands. Plain numbers only, shared by the map tool (raipur-sample/tools/bake.mjs) and by nit.js.
// Roads, the campus outline and the hostel outlines are OpenStreetMap; the other buildings are placed by eye after looking at the satellite picture.
// A frame: origin, angle; s = to the right, t = into the plot (left of s, so "up" when s points east).
export const frame = (x, z, deg, flip = 1) => { const a = deg*Math.PI/180, U = [Math.cos(a), Math.sin(a)], V = [U[1]*flip, -U[0]*flip]; return { O: [x, z], U, V, at: (s, t) => [x+U[0]*s+V[0]*t, z+U[1]*s+V[1]*t], loc: (X, Z) => [(X-x)*U[0]+(Z-z)*U[1], (X-x)*V[0]+(Z-z)*V[1]], yaw: Math.atan2(-U[1], U[0]), face: (ds, dt) => Math.atan2(U[0]*ds+V[0]*dt, U[1]*ds+V[1]*dt) }; };
export const quad = (F, s0, s1, t0, t1) => [F.at(s0, t0), F.at(s1, t0), F.at(s1, t1), F.at(s0, t1)];
export const CAMPUS = [[-3907,-193],[-3919,-185],[-4074,-335],[-4074,-348],[-4078,-352],[-4086,-359],[-4094,-365],[-4097,-362],[-4107,-371],[-4112,-367],[-4281,-520],[-4528,-758],[-4429,-870],[-4420,-875],[-3922,-756],[-3784,-714],[-3658,-685],[-3562,-650],[-3360,-603],[-3305,-578],[-3446,-278],[-3463,-291],[-3471,-290],[-3474,-277],[-3494,-288],[-3513,-248],[-3539,-194],[-3532,-187],[-3510,-155],[-3565,-105],[-3588,-113],[-3683,-199],[-3803,-307]];
// main building: front-left corner; the gate; architecture; lecture block + library; computer centre; canteen; sports hall; guest house
export const M = frame(-4023, -488, 12), AR = frame(-4122.5, -458, 12), GT = frame(-4091, -362, 42.5), CC = frame(-3838, -549, 12), CT = frame(-3842, -494, 12), SP = frame(-3776, -566, 12), GH = frame(-4056, -630, 12), DS = frame(-4243, -718, 42), TM = frame(-3814, -634, 12), BK = frame(-4157, -408, 42);
// hostels: [name, frame at the left end of the corridor side, length, floors, wings behind [[s0, s1, depth]]]
const H = (n, cx, cz, deg, s0, t0, len, fl, back, flip = 1) => { const q = frame(cx, cz, deg, flip), p = q.at(s0, t0); return { n, F: frame(p[0], p[1], deg, flip), len, fl, back }; };
export const HOSTELS = [H('Hostel A', -3598, -448, 42.2, -36, -14.5, 72, 4, [[6, 15, 12], [29, 36, 12], [59, 68, 14]]), H('Hostel B', -3499.5, -448.2, -47.5, -36, -5, 84, 4, [[6, 15, 9], [31, 41, 9]]), H('Hostel C', -3564.2, -523, -47.9, -49, 2.5, 92, 4, [[7, 16, 9], [30, 40, 10], [61, 71, 9]], -1),
  H('Hostel D', -3621.2, -391.9, 41.3, -44, 1, 88, 4, [[9, 27, 9], [58, 68, 8]]), H('Hostel F', -3547.6, -324.1, 41.3, -44, 1, 88, 4, [[9, 27, 9], [58, 68, 8]]), H('Hostel G', -3722.8, -286.9, 42.1, -29, 0, 64, 4, [[8, 18, 9], [40, 50, 9]]), H('Hostel H', -3624.6, -205.4, -47.6, -36, -5, 77, 5, [[33, 44, 9], [60, 70, 9]]), H('Hostel E', -4181.3, -622.2, -47.6, -18, -2, 44, 3, [[6, 16, 10]])];
export const HW = 9.2, MW = 11.4; // width of a hostel bar and of a wing of the main building
// Nalanda Parisar, the auditorium, the pool
export const NL = { c: [-3761, -166], r: 16.5 }, NB = frame(-3882, -204, 42.8), AU = { c: [-4332, -417], r: 31 }, NG = [-3903, -188];
const disc = (c, r, n = 20) => Array.from({ length: n }, (_, i) => [c[0]+Math.cos(i/n*6.28318)*r, c[1]+Math.sin(i/n*6.28318)*r]);
export const SOLID = [quad(M, -1, 102, -1, 114), quad(M, 78, 114, -8, 0), quad(M, 84, 163, 0, 114), quad(M, -2, 150, 112, 152), quad(AR, -1, 63, -1, 69), quad(CC, -1, 43, -1, 21), quad(CT, -1, 27, -1, 15), quad(SP, -1, 25, -1, 33), quad(GH, -1, 27, -1, 13), quad(DS, -1, 19, -1, 11), quad(TM, -5, 5, -5, 6), quad(BK, -1, 13, -1, 8),
  ...HOSTELS.flatMap(h => [quad(h.F, -1.5, h.len+1.5, -2, HW+1), ...h.back.map(b => quad(h.F, b[0]-.5, b[1]+.5, HW, HW+b[2]+1))]), disc(NL.c, NL.r+2), quad(NB, -1, 85, -1, 14), disc(AU.c, AU.r)];
// courtyards, gardens, grounds: grass
export const CRICKET = { c: [-3905, -330], r: 56 }, FOOTBALL = quad(M, 212, 300, 2, 64);
export const LAWNS = [quad(M, 2, 70, -46, -14), quad(M, 74, 128, -64, -30), disc(CRICKET.c, CRICKET.r, 32), FOOTBALL, quad(AR, 12, 49.5, 2, 55.5), quad(M, 11.9, 72.1, 11.9, 49.5), quad(M, 11.9, 72.1, 61.9, 100.1), quad(M, 84.5, 149.5, 56.9, 87.5), disc([-3800, -120], 20)];
// paving and tarmac that the street map does not have
export const PAVED = [quad(GT, -11, 11, -14, 22), quad(M, -14, 98, -13, -2), quad(M, 97, 132, -26, -2), quad(AR, 64, 80, -10, 70), quad(CT, -6, 32, -16, -1), quad(CC, -4, 46, -14, -1), quad(SP, -4, 28, -12, -1), quad(M, 20, 62, -98, -66), quad(NB, -24, 88, -16, -1), disc(NL.c, NL.r+9), disc(AU.c, AU.r+14, 28)];
// no trees here
export const CLEAR = [quad(TM, -7, 7, -16, 7), quad(AR, 18, 44, -24, 4), quad(GT, -16, 16, -6, 40), quad(M, 74, 128, -40, -14), quad(M, -14, 135, -30, 152), disc(CRICKET.c, CRICKET.r+3, 24), FOOTBALL, quad(GT, -14, 14, -22, 60), quad(M, 18, 64, -100, -64), quad(M, 208, 304, 62, 100)];
export const BALL = { basket: frame(-3706, -600, 12), volley: frame(-3668, -582, 12) };
export const SITES = [CAMPUS, [[-4112,-367],[-4074,-335],[-4040,-300],[-4100,-345]], [[-3919,-185],[-3907,-193],[-3803,-307],[-3683,-199],[-3588,-113],[-3540,60],[-3660,35],[-3745,-18],[-3800,-62],[-3895,-150]], [[-4386,-340],[-4240,-490],[-4300,-540],[-4420,-640],[-4520,-500]], [[-4300,-512],[-4068,-286],[-4120,-200],[-4375,-430]], [[-4046,-262],[-3960,-186],[-3868,-102],[-3752,4],[-3800,60],[-3890,40],[-4050,30],[-4100,-110]]];
export const OSM_OWN = new Set([360999861, 360999862, 360999863, 360999864, 360999865, 361002595, 361002598, 361002599, 361002600, 1250866043, 1250868998, 902277967, 361002604]); // drawn by nit.js
// neighbours that are only seen from outside: [x, z, width, depth, angle, floors, name]
export const AROUND = [[-4236, -318, 64, 20, 42, 3, 'Science College'], [-4196, -262, 40, 15, 42, 2, 'Science College'], [-3968, -128, 56, 20, 42, 4, 'Ayush University'], [-3878, -18, 62, 18, 41, 3, 'Ayurvedic College'], [-3838, 32, 34, 14, 41, 2, 'Ayurvedic College']];
