# Small sound toolbox: loading recordings, filters, tones, loudness. numpy only.
import functools, os, subprocess
import numpy as np
SR = 44100
PACKS = os.environ.get('SOUNDS', '/tmp/dl')  # a folder with the unpacked npm packages, see docs/development.md
WYZOWL = f'{PACKS}/_fastmotion_sfx/package/sounds'
VSCO1 = f'{PACKS}/_minicut_music-samples-1/package/VSCO-2-CE'
VSCO2 = f'{PACKS}/_minicut_music-samples-2/package/VSCO-2-CE'

@functools.lru_cache(None)
def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-t', '8', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    x = x[max(0, np.argmax(np.abs(x) > 0.03 * np.abs(x).max()) - 40):]
    return x / np.abs(x).max()
W = lambda n: load(f'{WYZOWL}/{n}.flac')

def rate(x, r):  # faster and higher, or slower and lower
    i = np.arange(0, len(x) - 1, r)
    return np.interp(i, np.arange(len(x)), x)
def cut(x, secs, fade=0.3):  # shorten with a smooth end
    n = min(len(x), int(secs * SR)); x = x[:n].copy(); k = max(1, int(n * fade))
    x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return x
def attack(x, secs):
    x = x.copy(); k = min(len(x), int(secs * SR)); x[:k] *= np.linspace(0, 1, k) ** 1.5; return x
def spec(x, shape):
    n = len(x) + SR // 4; f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(np.fft.rfft(x, n) * shape(np.maximum(f, 1)), n)[:len(x)]
hp = lambda x, fc, o=2: spec(x, lambda f: 1 / np.sqrt(1 + (fc / f) ** (2 * o)))
lp = lambda x, fc, o=2: spec(x, lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * o)))
def mix(*parts):  # (sound, gain, start in seconds)
    parts = [(*p, 0)[:3] if isinstance(p, tuple) else (p, 1, 0) for p in parts]
    out = np.zeros(max(len(s) + int(t * SR) for s, _, t in parts))
    for s, g, t in parts: i = int(t * SR); out[i:i + len(s)] += g * s
    return out

def T(secs): return np.arange(int(secs * SR)) / SR
def tone(f, secs, partials=((1, 1, 1),), a=0.002, bend=0):  # partials: (ratio, loudness, decay relative to secs)
    t = T(secs); y = np.zeros(len(t))
    for r, g, d in partials:
        if f * r < 16000: y += g * np.sin(2 * np.pi * f * r * (t + bend * (np.exp(-t * 30) - 1) / -30)) * np.exp(-5 * t / (secs * d))
    return attack(y, a)
def sweep(secs, f0, f1, width=0.5, shape=None, seed=1):  # moving band of air
    n = int(secs * SR); N = 1024; H = 256; g = np.random.default_rng(seed)
    x = g.standard_normal(n + 2 * N); out = np.zeros(n + 2 * N); win = np.hanning(N); fr = np.maximum(np.fft.rfftfreq(N, 1 / SR), 20)
    for i in range(0, n + N, H):
        c = f0 * (f1 / f0) ** min(1, i / n); m = np.exp(-0.5 * (np.log(fr / c) / width) ** 2)
        out[i:i + N] += np.fft.irfft(np.fft.rfft(x[i:i + N] * win) * m) * win / np.sqrt(m.sum())
    y = out[N // 2:N // 2 + n]; u = np.linspace(0, 1, n)
    y = y * (np.sin(np.pi * u ** 0.6) ** 2 if shape is None else shape(u)); return y / np.abs(y).max()

def heard(x, w=0.05):  # loudest moment as an ear on a phone speaker takes it, in dB
    y = hp(x, 300); n = int(w * SR); y = np.pad(y, n)
    c = np.cumsum(y * y); return 10 * np.log10((c[n:] - c[:-n]).max() / n + 1e-12)
def loop(x, secs, over=0.4):  # crossfades the end into the start
    n, k = int(secs * SR), int(over * SR); x = np.resize(x, n + k) if len(x) < n + k else x[:n + k]; y = x[:n].copy(); u = np.linspace(0, np.pi / 2, k)
    y[:k] = x[:k] * np.sin(u) + x[n:n + k] * np.cos(u); return y
