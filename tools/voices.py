# one voice for tools/voices.mjs: reads [[clip, text], ...] and writes public/voice/<voice>/<clip>.mp3
import sys, json, re, subprocess, warnings; warnings.filterwarnings('ignore')
import numpy as np, torch; torch.set_num_threads(2)
from kokoro import KPipeline
v = sys.argv[1]; jobs = json.load(sys.stdin)
# voice, speed, how much higher it is played (children)
SET = {'m1': ('hm_omega', 1.0, 1), 'm2': ('hm_psi', 1.02, 1), 'f1': ('hf_alpha', 1.0, 1), 'f2': ('hf_beta', 1.0, 1), 'k1': ('hf_beta', .9, 1.17), 'k2': ('hf_alpha', .88, 1.24)}[v]
# how the names are really said here
IPA = {'Ghadi Chowk': 'ɡˈʌɽi ʧˈɔːk', 'Jaistambh Chowk': 'ʤˈA stˈʌmbʰ ʧˈɔːk', 'Kutchery Chowk': 'kəʧˈɛɹi ʧˈɔːk', 'Telibandha Talab': 'tˌAlibˈɑːnda təlˈɑːb', 'Telibandha': 'tˌAlibˈɑːnda', 'Gandhi Udyan': 'ɡˈɑːndi ʊdjˈɑːn', 'Raja Talab': 'ɹˈɑːʤa təlˈɑːb', 'Bhagat Singh Chowk': 'bˈʌɡət sˈɪŋ ʧˈɔːk', 'Lalganga': 'lˌɑːlɡˈʌŋɡa', 'Malviya': 'mˈɑːlvija', 'Moti Bagh': 'mˈOti bˈɑːɡ', 'Shankar Nagar': 'ʃˈʌŋkəɹ nˈʌɡəɹ', 'Raipur': 'ɹˈIpʊɹ', 'Chhattisgarh': 'ʧʰˈʌtisɡˌʌɽ', 'poha': 'pˈOha', 'jalebi': 'ʤəlˈAbi', 'muthiya': 'mˈʊtʰija', 'fara': 'fˈɑːɹa', 'Namaste': 'nəmˈʌsteː', 'Arre': 'əɹˈeː', 'samosas': 'səmˈOsəz', 'GE Road': 'ʤˈi ˈi ɹˈOd', 'viva': 'vˈIva'}
IPA = {k: s.replace('eː', 'A') for k, s in IPA.items()}
rx = re.compile(r'\b(' + '|'.join(sorted(map(re.escape, IPA), key=len, reverse=True)) + r')\b')
def spoken(t):
    t = re.sub(r'1\.5 kilometres', 'one and a half kilometres', t); t = re.sub(r'(\d)\.5 kilometres', r'\1 and a half kilometres', t)
    return rx.sub(lambda m: f'[{m[1]}](/{IPA[m[1]]}/)', t.replace('north-', 'north ').replace('south-', 'south '))
p = KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M')
for id, t in jobs:
    a = np.concatenate([r.audio.numpy() for r in p(spoken(t), voice=SET[0], speed=SET[1])]); e = np.abs(a) > .012; i = np.flatnonzero(e); a = a[max(0, i[0]-600):i[-1]+1900]; a = a*(.2/max(.02, np.sqrt(np.mean(a[np.abs(a) > .02]**2)))); 
    f = f'aresample=24000,asetrate={int(24000*SET[2])},aresample=24000,' if SET[2] != 1 else ''
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-af', f + 'highpass=f=80,acompressor=threshold=-20dB:ratio=2.2:attack=8:release=90,alimiter=limit=.85,afade=t=in:d=0.01', '-ac', '1', '-ar', '24000', '-b:a', '40k', f'public/voice/{v}/{id}.mp3'], input=a.astype('<f4').tobytes(), check=True)
print(v, len(jobs), flush=True)
