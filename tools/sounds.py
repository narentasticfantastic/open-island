# Long, natural loops and horns for public/sfx from the raw recordings (credits in CREDITS.md):
#   uv run --with numpy --with soundfile python tools/sounds.py <folder with the BigSoundBank mp3 files> <folder with the short engine loops>
# A loop is written with .25 s of its own wrap-around on both sides, so the player can loop its middle without a click.
import sys, subprocess, json, numpy as np
R, E = sys.argv[1:3]; SR = 44100; rng = np.random.default_rng(7); J = {}
def rd(f, a=0, d=None): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), *(['-t', str(d)] if d else []), '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
def wr(n, x, k='96k', af='anull'): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af, '-b:a', k, f'public/sfx/{n}.mp3'], input=x.astype('<f4').tobytes(), check=True)
def rms(x, v): return x*(v/np.sqrt(np.mean(x**2)))
def loop(n, x, k='96k'): p = SR//4; J[n] = round(len(x)/SR, 6); x = x*min(1, .97/np.abs(x).max()); wr(n, np.concatenate([x[-p:], x, x[:p]]), k)
def wrap(x, f): f = int(f*SR); w = np.sqrt(np.linspace(0, 1, f)); y = x[:-f].copy(); y[:f] = y[:f]*w+x[-f:]*w[::-1]; return y
# engine: the 0.6 s loops sound like a machine because they repeat; here their cycles are shuffled, so that no two moments are the same
for i in range(6):
    x = rd(f'{E}/engine_{i}.wav'); x -= x.mean(); f = np.abs(np.fft.rfft(x, 1 << 18))**2; ac = np.fft.irfft(f)[:4000]; lo, hi = 200, 1400; P = lo+int(np.argmax(ac[lo:hi])); g = P*4; w = np.hanning(g+1)[:-1]; n = int(3.4*SR/(g//2)); N = n*(g//2); y = np.zeros(N); last = -1; K = len(x)//P
    for q in range(n):
        k = int(rng.integers(K)); k = (k+1)%K if k == last else k; last = k; j = (np.arange(g)*1.0+k*P)%len(x); G = np.interp(j, np.arange(len(x)+1), np.append(x, x[0]))
        if q and True: # slide the grain to where it fits the sound so far
            a = (np.arange(g//2)+q*(g//2))%N; best, bo = -1e9, 0
            for o in range(-P//2, P//2, 6):
                s = np.dot(y[a], x[(np.arange(g//2)+k*P+o)%len(x)]*w[:g//2]); best, bo = (s, o) if s > best else (best, bo)
            G = x[(np.arange(g)+k*P+bo)%len(x)]
        y[(np.arange(g)+q*(g//2))%N] += G*w*(1+rng.normal()*.07)
    loop(f'engine_{i}', rms(y, .2)); print(i, 'cycle', P, round(SR/P, 1), 'Hz', round(N/SR, 2), 's')
loop('idle', rms(wrap(rd(f'{R}/0534.mp3', 14, 7.6), .5), .16)); wr('start', rms(rd(f'{R}/0534.mp3', .1, 2.6), .16), '96k', 'afade=t=out:st=1.7:d=0.9')
loop('diesel', rms(wrap(rd(f'{R}/0967.mp3', 10, 6.5), .4), .16))
h = rd(f'{R}/0850.mp3', 4.7, 1.9); loop('horn_0', rms(wrap(h, .25), .2)); wr('horn_1', rms(rd(f'{R}/0969.mp3', 1.35, .62), .2)); wr('horn_2', rms(rd(f'{R}/0257.mp3'), .2)); wr('horn_bus', rms(rd(f'{R}/3594.mp3'), .2)); wr('horn_truck', rms(rd(f'{R}/2721.mp3'), .2))
for n, f, a, d, v in [('city', '3030', float(sys.argv[3]) if len(sys.argv) > 3 else 83, 26, .09), ('birds', '0100', 8, 26, .08), ('rain', '1289', 20, 14, .1)]: loop(n, rms(wrap(rd(f'{R}/{f}.mp3', a, d), 2), v), '72k')
s = rd(f'{E}/skid.wav'); loop('skid', rms(s, .16), '80k'); open('src/loops.js', 'w').write('// written by tools/sounds.py: length of every loop in public/sfx, in seconds\nexport default ' + json.dumps(J) + ';\n'); print(J)
