# Paints the uniforms of the Holy Cross people: finds for every point of the picture where on the body it lies, then colours it.
# After tools/school-people.mjs. Alpha tells the game: .8 skin, .6 cloth whose colour changes from person to person, .4 tie that only shows on a shirt.
import json, sys, numpy as np
from PIL import Image, ImageFilter
W, H = 2048, 1024
hexc = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float)/255
def blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 2)*127).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), float)/127
SKIN = dict(boy=(.70, .51, .39), boy2=(.66, .47, .35), girl=(.73, .55, .43), saree=(.74, .56, .44), kurta=(.77, .59, .47), father=(.71, .53, .42), sir=(.69, .50, .38))  # wanted skin colour, sRGB
SRC = dict(boy='Male_Child_01/cm001', boy2='Male_Child_02/cm012', girl='Female_Child_01/cf001', saree='Business_Female_04/f020', kurta='Female_Adult_14/f017', father='Male_Adult_03/m004', sir='Male_Adult_14/m012')
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def make(key):
    m = json.load(open(f'raw/school/{key}.json')); n = m['nv']; f = np.fromfile(f'raw/school/{key}.f32', 'f4'); P = f[:n*3].reshape(n, 3); uv = f[n*6:n*8].reshape(n, 2); sl = f[n*8:n*9]; bone = f[n*9:n*10].astype(int); T = np.fromfile(f'raw/school/{key}.u32', 'u4').reshape(-1, 3); T = T[sl[T[:, 0]] == 0]
    S = 1024; pos = np.full((S, S, 3), np.nan); bn = np.zeros((S, S), int)-1; U = np.stack([(uv[:, 0]-np.floor(uv[:, 0]))*S, (1-uv[:, 1])*S], 1)
    for a, b, c in T:
        A, B, C = U[a], U[b], U[c]; x0, x1 = int(max(0, min(A[0], B[0], C[0])-1.5)), int(min(S-1, max(A[0], B[0], C[0])+1.5)); y0, y1 = int(max(0, min(A[1], B[1], C[1])-1.5)), int(min(S-1, max(A[1], B[1], C[1])+1.5)); D = (B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1])
        if abs(D) < 1e-9 or x1-x0 > 500: continue
        X, Y = np.meshgrid(np.arange(x0, x1+1)+.5, np.arange(y0, y1+1)+.5); l = ((B[1]-C[1])*(X-C[0])+(C[0]-B[0])*(Y-C[1]))/D; q = ((C[1]-A[1])*(X-C[0])+(A[0]-C[0])*(Y-C[1]))/D; r = 1-l-q; e = 1.2/max(1, abs(D)**.5); ok = (l > -e) & (q > -e) & (r > -e)
        w = l[..., None]*P[a]+q[..., None]*P[b]+r[..., None]*P[c]; pos[y0:y1+1, x0:x1+1][ok] = w[ok]; k = np.argmax(np.stack([l, q, r]), 0); bn[y0:y1+1, x0:x1+1][ok] = np.array([bone[a], bone[b], bone[c]])[k][ok]
    N = m['names']; isb = lambda *w: np.isin(bn, [i for i, x in enumerate(N) if any(q in x for q in w)]); known = bn >= 0; x, y, z = [np.nan_to_num(pos[..., i]) for i in range(3)]; yn, yp, yk, yh, yf = m['yNeck'], m['yPel'], m['yKnee'], m['yHip'], m['yFoot']
    im = Image.open(f'raw/people/{SRC[key]}_body_color.tga').convert('RGB').resize((S, S), Image.LANCZOS); c = np.asarray(im, float)/255; lum = c@np.array([.3, .59, .11]); r, g, b = c[..., 0], c[..., 1], c[..., 2]; out = c.copy(); al = np.ones((S, S)); rng = np.random.default_rng(3); weave = 1+(rng.random((S, S))-.5)*.05
    hand = isb('Hand', 'Finger'); arm = isb('Arm', 'Forearm'); leg = isb('Thigh', 'Calf'); foot = isb('Foot', 'Toe'); want = np.array(SKIN[key]); hm = hand & (r > b*1.25) & (r > .12); sk = want/np.median(c[hm], 0)
    def shade(mask, lo=.72, hi=1.25, pw=.8):  # folds of the original cloth, without its colour
        v = lum[mask & known]; md = np.median(v) if v.size else .5; return np.clip((np.maximum(lum, .01)/max(md, .02))**pw, lo, hi)
    def put(mask, col, sh=1, a=1.):
        q = hexc(col)[None, None]*(np.ones((S, S))*sh*weave)[..., None]; out[mask] = q[mask]; al[mask] = a
    def skin(mask, cuff=None):
        out[mask] = np.minimum(c*sk, 1)[mask]; al[mask] = .8
        if cuff: put(mask & ~isb('Finger') & ((r < b*1.22) | (lum < np.median(lum[hm])*.55)), cuff)
    front = z > .01; torso = known & ~hand & ~arm & ~leg & ~foot; neck = yn-.165; vw = np.clip((y-neck)/.165, 0, 1)*.066
    if key == 'boy':
        top = known & ~hand & (((b > r*1.7) & (b > g*1.25) & (y > yp-.16)) | (torso & (y > yp+.02)) | arm); blue = (b > r*1.5) & (b > g*1.15) & (lum < .45); sh = np.where(blue, shade(top & blue), 1.); sh = np.where(blur(blue.astype(float), 9) < .93, 1+(blur(sh, 6)-1)*.4, sh)
        put(known & ~hand & ~top, '#553726', shade(leg, .6, 1.4)); put(top, '#a31f20', sh, .6); put(top & (y < yp-.045) & (y > yp-.13) & ~arm, '#8d1a1b', sh*(.86+.14*np.sin(x*700)), .6)
        v = top & front & (y > neck) & (abs(x) < vw); put(v, '#d5c9aa'); put(top & ~arm & (y > yn-.030), '#d5c9aa'); put(v & (abs(x) < .008+(yn-y)*.075), '#56301d'); put(top & front & ~v & (y < neck+.01) & (abs(x) < .021), '#a31f20', sh, .4); put(foot | (known & (y < .055)), '#17171a', np.clip(lum*1.6, .6, 1.6)); skin(hand)
    if key == 'boy2':
        shirt = known & ~hand & (r > b*1.9) & (r > .42) & (y > yp-.2) | (torso & (y > yp-.02)); sleeve = arm & (r > .42); shirt |= sleeve; ck = shirt & (r > .5) & (b < .35); sh = np.where(ck, shade(shirt & ck), 1.); sh = np.where(blur(ck.astype(float), 7) < .94, 1+(blur(sh, 7)-1)*.3, sh); low = known & ~hand & ~arm & ~shirt; put(low, '#553726', np.where(lum > .2, shade(leg & (y > yk)), 1)); sh_ = low & (y < yk-.012); skin(sh_); put(low & (y < yf+.17), '#eceae2', 1+.04*np.sin(y*1100)); put(shirt, '#d3c6a5', sh); fr = shirt & front & ~arm; put(fr & (abs(x) < .009), '#c0b391', sh)
        for k in range(6): put(fr & ((x**2+(y-(yn-.10-k*.075))**2) < .0055**2), '#f8f4e8')
        put(shirt & ~arm & (y > yn-.028), '#d9ceb2'); put(fr & (y > yn-.22) & (abs(x) < .010+(yn-y)*.055), '#56301d'); put(low & ((y < yf-.005) | foot), '#17171a', np.clip(.6+lum*1.5, .6, 1.5)); skin(hand | (arm & ~sleeve))
    if key == 'girl':
        bod = known & ~hand & (r > g*2) & (b > g*2); sh = shade(bod, .7, 1.3); sl_ = known & ~hand & ~leg & ~foot & ~bod; put(sl_, '#d5c9aa', shade(sl_, .8, 1.1)); put(bod | (torso & (y < yn-.14)), '#5f3c29', np.where(bod, sh, 1), .6); v = torso & front & (y > neck+.02) & (abs(x) < vw*1.15); put(v, '#d5c9aa'); put(torso & (y > yn-.04), '#d9ceb2'); put(v & (abs(x) < .008+(yn-y)*.07), '#56301d'); low = known & (leg | foot | (y < yp-.05)) & ~hand; put(low, '#b98363', np.clip(shade(low, .9, 1.06), .9, 1.06), .8); put(low & (y < yk-.10), '#f2f0ea', 1+.05*np.sin(y*900)); put(foot & (y < yf+.012) | (known & (y < .06)), '#16161a', np.clip(.7+lum*.6, .7, 1.4)); skin(hand)
    if key == 'saree':
        up = known & ~hand & ~leg & ~foot; sh = shade(up & (lum < .3), .8, 1.35, .5); sh = np.where(lum > .3, 1, sh); put(up, '#b9b2ad', sh, .6); fa = isb('Forearm') | (isb('UpperArm') & (abs(x) > .30)); put(fa, '#b27f60', 1, .8); put(torso & (y > yn-.075) & front & (abs(x) < .085), '#b88565', 1, .8); put(known & (leg | (y < yp-.1)) & ~hand, '#8a8480', 1, .6); put(foot, '#3a2820', np.clip(.8+lum, .8, 1.5)); skin(hand, '#b27f60')
    if key == 'kurta':
        up = known & ~hand & ~leg & ~foot; put(up, '#c2bcb6', shade(up, .75, 1.2, .6), .6); put(torso & front & (y > yn-.10) & (abs(x) < .055), '#b88565', 1, .8); put(torso & front & (y > yn-.115) & (y < yn-.10) & (abs(x) < .06), '#e6cf8e'); put(leg, '#e9e2d2', shade(leg, .8, 1.15, .5)); put(foot, '#4a2f22', np.clip(.8+lum, .8, 1.5)); skin(hand)
    if key == 'father':
        up = known & ~hand & ~leg & ~foot; put(up, '#d8d5cc', np.clip(1+(blur(lum, 3)-blur(lum, 26))*1.1, .82, 1.06)); fr = torso & front; put(fr & (abs(x) < .0035), '#c9c5ba')
        for k in range(12): put(fr & ((x**2+(y-(yn-.07-k*.055))**2) < .0065**2), '#f8f7f2')
        put(torso & (y > yn-.03), '#f7f6f2'); cy = yn-.235; cord = fr & (abs(abs(x)-(y-cy)*.42) < .0028) & (y > cy); put(cord, '#6b4a2b'); put(fr & (((abs(x) < .007) & (y < cy) & (y > cy-.085)) | ((abs(x) < .027) & (abs(y-(cy-.028)) < .007))), '#5a3318'); put(leg | (known & (y < yp-.1) & ~hand), '#ddd9cf'); skin(hand, '#d8d5cc')
    if key == 'sir':
        skc = (r > b*1.35) & (r > g*1.15) & isb('Forearm', 'Arm'); kh = (r > b*1.28) & (y < yp+.12); up = known & ~hand & ~foot & ~skc & (y > yp-.22) & ~kh; put(up, '#b7c4d2', shade(up, .75, 1.18), .6); low = known & ~hand & ~foot & ~up & ~skc; put(low, '#3a3d44', shade(low, .7, 1.4)); put(foot, '#1d1512', np.clip(.6+lum*1.3, .6, 1.5)); skin(hand | skc)
    # head: darker skin, dark hair
    hs = 512; hd = np.asarray(Image.open(f'raw/people/{SRC[key]}_head_color.tga').convert('RGB').resize((hs, H), Image.LANCZOS), float)/255; gy, gx = np.mgrid[0:H, 0:hs]; u, v = (gx+.5)/hs, (gy+.5)/H; eye = (v > .55) & (u < .36); ha = np.full((H, hs), .8); hl = hd@np.array([.3, .59, .11]); ck = hd[int(H*.36):int(H*.42), int(hs*.36):int(hs*.64)].reshape(-1, 3); q = np.minimum(hd*(want/np.median(ck, 0)), 1)
    if key in ('girl', 'kurta', 'sir', 'saree', 'boy', 'father'):
        d = abs(u-.5); line = {'girl': .155, 'kurta': .13, 'saree': .115, 'boy': .15, 'sir': .10, 'father': .14}[key]; edge = {'girl': .21, 'kurta': .20, 'saree': .21, 'boy': .20, 'sir': .23, 'father': .22}[key]; top = line+(d/edge)**2.6*.16; hair = ss(-.025, .015, top-v); ear = ss(.0, .02, d-.24)*ss(.30, .31, v)*(v < .45); hair = np.maximum(hair*(1-ear*(d < .31)), ss(0, .03, d-.31)*(v < .405+.0*d)); 
        if key in ('girl', 'kurta', 'saree'): hair = np.maximum(hair, (v > .60) & (u > .46))
        if key in ('boy', 'sir', 'saree'): hair = hair*ss(.62, .40, hl)
        rib = (hd[..., 0] > hd[..., 1]*1.12) & (abs(hd[..., 1]-hd[..., 2]) < .09) & (hl > .5) & ((v > .85) | (d > .45)) if key == 'girl' else np.zeros_like(hair, bool)
        if key != 'father': hq = np.clip(hl[..., None]*{'girl': .30, 'kurta': .30, 'sir': .42}.get(key, .5)*np.array([1.05, .92, .84]), 0, .3); q = q*(1-hair[..., None])+hq*hair[..., None]; ha = np.where(hair > .5, 1., ha)
        else: q = q*(1-hair[..., None])+np.clip(hl[..., None]*np.array([1.12, 1.10, 1.06]), 0, .9)*hair[..., None]
        q[rib] = hexc('#b3202a')*(.5+hl[rib][:, None]*.7); ha[rib] = 1
    er = np.hypot(u-.262, (v-.928)); q[eye] = (hd*np.array([.86, .80, .74]))[eye]; ir = eye & (er < .030); q[ir] = np.clip(hl[ir][:, None]*np.array([.42, .25, .15]), 0, .5); q[eye & (er < .009)] = .03; ha[eye] = 1; A = np.zeros((H, W, 4)); A[:, :1024, :3] = out; A[:, :1024, 3] = al; A[:, 1024:1536, :3] = q; A[:, 1024:1536, 3] = ha
    # sewn-on cloth
    R = 512; gy, gx = np.mgrid[0:R, 0:R]; u, v = (gx+.5)/R, (gy+.5)/R; col = np.ones((R, R, 3))*.5; ca = np.ones((R, R)); noise = 1+(np.random.default_rng(5).random((R, R))-.5)*.08
    if key == 'girl': fo = .80+.24*(.5+.5*np.sin(u*6.28318*16+.6)); col = hexc('#5f3c29')*(fo*(1-.10*v)*noise)[..., None]; ca[:] = .6
    if key == 'father': fo = .93+.07*np.sin(u*6.28318*9); col = hexc('#d8d5cc')*(fo*(1-.06*v)*noise)[..., None]; d = abs(u-.25); col[d < .0035] = hexc('#c9c5ba')
    if key in ('saree', 'kurta'):
        fo = .86+.16*(.5+.5*np.sin(u/.62*6.28318*(11 if key == 'saree' else 7))); base = hexc('#c2bcb6' if key == 'kurta' else '#b9b2ad'); col = base*(fo*noise)[..., None]; ca[:] = .6; bt = (np.hypot((u*22)%1-.5, (v*24)%1-.5) < .13); col[bt] = hexc('#ead9a4')*.95; ca[bt] = 1
        bd = (v > .955) & (u < .63); col[bd] = hexc('#c9a24a')*(.8+.3*((u[bd]*160)%1 > .5))[:, None]; ca[bd] = 1; pl = u > .63; t = (u-.64)/.36; e = pl & ((t < .10) | (t > .90) | (v > .93))
        if key == 'kurta': col[pl] = hexc('#efe5cf')*noise[pl][:, None]; ca[pl] = 1; bt = pl & (np.hypot((u*26)%1-.5, (v*30)%1-.5) < .16); col[bt] = hexc('#b5394a')
        col[e] = (hexc('#c9a24a') if key == 'saree' else hexc('#b5394a'))*(.8+.3*((v[e]*90)%1 > .5))[:, None]; ca[e] = 1
    A[:512, 1536:, :3] = col; A[:512, 1536:, 3] = ca
    try:
        o = np.asarray(Image.open(f'raw/people/{SRC[key]}_opacity_color.tga').convert('RGBA').resize((512, 512), Image.LANCZOS), float)/255; t = o[..., :3]*(.42 if key != 'father' else 1.); A[512:, 1536:, :3] = t; A[512:, 1536:, 3] = np.where(o[..., 3] > .42, 1., 0.)
    except FileNotFoundError: A[512:, 1536:, 3] = 1
    # grow colours past the seams so that no dark line shows
    kn = np.zeros((H, W), bool); kn[:, :1024] = known; body = Image.fromarray((np.clip(A[..., :3], 0, 1)*255).astype('uint8')); 
    for _ in range(6):
        a = np.asarray(body, float); w = kn.astype(float); s = np.zeros_like(a); t = np.zeros((H, W))
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): s += np.roll(a*w[..., None], (dy, dx), (0, 1)); t += np.roll(w, (dy, dx), (0, 1))
        new = ~kn & (t > 0); new[:, 1024:] = False; a[new] = s[new]/t[new][:, None]; al2 = A[..., 3]; A[..., 3] = al2; kn |= new; body = Image.fromarray(a.astype('uint8'))
    img = np.dstack([np.asarray(body), (np.clip(A[..., 3], 0, 1)*255).round().astype('uint8')]); Image.fromarray(img, 'RGBA').save(f'public/raipur/school-{key}.webp', quality=86, method=6, exact=True); print(key, known.mean().round(2))
from concurrent.futures import ProcessPoolExecutor
if __name__ == '__main__':
    with ProcessPoolExecutor(7) as ex: list(ex.map(make, sys.argv[1:] or list(SRC)))
