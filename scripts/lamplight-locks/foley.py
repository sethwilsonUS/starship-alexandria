"""Original, mono vault Foley. Run with NumPy and FFmpeg with libvorbis and libmp3lame."""

import os
from pathlib import Path
import subprocess

import numpy as np

RATE = 48_000
ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / "public/lamplight/locks"


def render(opens):
    rng = np.random.default_rng(1819 + int(opens))
    out = np.zeros(round((0.98 if opens else 0.48) * RATE))

    def stamp(when, length, volume, strike):
        first = round(when * RATE)
        window = out[first : first + round(length * RATE)]
        t = np.arange(len(window)) / RATE
        signal = strike(t)
        window += volume * signal

    def metal(at, strength, modes, pitch=1):
        # Damped resonances share the same onset. Each surface has a different
        # set of overtones and lengths, like a thin brass plate on a heavy door.
        def hit(t):
            body = sum(
                gain * np.sin(np.pi * 2 * pitch * freq * t) * np.exp(-t / decay)
                for freq, gain, decay in modes
            )
            return body * (1 - np.exp(-t * 16000))

        stamp(at, 0.45, strength, hit)

    def scrape(at, duration, strength, low, high, attack, decay):
        def friction(t):
            f = np.fft.rfftfreq(len(t), 1 / RATE)
            transfer = np.interp(f, [0, low * 0.5, low, high, high * 1.5], [0, 0, 1, 1, 0])
            band = np.fft.irfft(np.fft.rfft(rng.normal(size=len(t))) * transfer, n=len(t))
            band /= np.sqrt(np.mean(band * band))
            return band * (1 - np.exp(-t / attack)) * np.exp(-t / decay)

        stamp(at, duration, strength, friction)

    brass = [(1058, 0.27, 0.005), (2413, 0.13, 0.011), (3363, 0.17, 0.009), (4709, 0.11, 0.003)]
    handle = [(417, 0.34, 0.009), (745, 0.12, 0.011), (1731, 0.12, 0.007), (2857, 0.11, 0.010)]
    door = [(96, 0.58, 0.061), (164, 0.32, 0.043), (274, 0.18, 0.037), (553, 0.08, 0.028)]

    def tick(at, strength, pitch):
        scrape(at - 0.014, 0.04, strength * 0.101, 920, 3670, 0.004, 0.008)
        scrape(at, 0.03, strength * 0.32, 740, 6110, 0.00013, 0.0036)
        scrape(at + 0.003, 0.081, strength * 0.18, 240, 1060, 0.00034, 0.008)
        scrape(at + 0.011, 0.040, strength * 0.12, 2000, 6100, 0.00015, 0.004)
        metal(at, strength * 0.74, brass, pitch)
        metal(at + 0.004, strength * 0.64, handle, pitch)
        metal(at + 0.012, strength * 0.19, brass, pitch * 0.84)

    if opens:
        # The Scriptorium describes four clicks followed by a deep brass sigh.
        for cue in [(0.034, 0.58, 0.98), (0.155, 0.60, 1.07), (0.270, 0.54, 1.01), (0.414, 0.73, 1.14)]:
            tick(*cue)
        for at in (0.068, 0.196, 0.324):
            scrape(at, 0.063, 0.092, 1280, 3590, 0.026, 0.024)
        # The bolt travels, reaches its rest and the air escapes.
        scrape(0.471, 0.19, 0.215, 285, 2270, 0.042, 0.064)
        scrape(0.491, 0.14, 0.068, 1770, 4330, 0.027, 0.041)
        metal(0.522, 0.27, handle, 0.73)
        metal(0.587, 0.90, door, 1.11)
        metal(0.592, 0.71, handle, 0.99)
        tick(0.596, 0.60, 0.87)
        metal(0.600, 0.76, [(572, 0.109, 0.084), (1624, 0.031, 0.105)])
        scrape(0.607, 0.35, 0.102, 410, 2170, 0.022, 0.089)
    else:
        # A short loose pull and a single dead stop, with a tiny rebound.
        tick(0.037, 0.72, 0.76)
        metal(0.044, 0.60, handle, 0.65)
        scrape(0.057, 0.09, 0.082, 670, 3100, 0.017, 0.036)
        metal(0.137, 1.22, door)
        metal(0.139, 0.72, handle, 0.70)
        scrape(0.137, 0.07, 0.31, 160, 2740, 0.0003, 0.0061)
        metal(0.171, 0.29, handle, 0.77)
        metal(0.194, 0.14, brass, 0.67)
        scrape(0.194, 0.08, 0.046, 1530, 5250, 0.001, 0.009)
        metal(0.214, 0.22, [(316, 0.15, 0.028), (672, 0.14, 0.036), (1590, 0.10, 0.038)])

    # The cabinet responds to the bolt. The strike sounds hollow at first,
    # then damps quickly, with a little play between the parts of the latch.
    center = 0.587 if opens else 0.137
    scrape(center - 0.002, 0.22, 0.41, 112, 730, 0.001, 0.020)
    scrape(center + 0.006, 0.14, 0.23, 490, 1750, 0.00012, 0.009)
    scrape(center + 0.052, 0.06, 0.112, 1050, 3850, 0.00038, 0.008)
    metal(center + 0.049, 0.20, handle, 0.61)

    # Short, low early reflections keep the transients distinct in mono.
    dry = out.copy()
    for delay, volume in [(0.016, 0.071), (0.029, -0.053), (0.046, 0.044), (0.067, 0.022)]:
        offset = round(delay * RATE)
        out[offset:] += dry[:-offset] * volume
    out[-2400:] *= np.linspace(1, 0, 2400)
    softened = np.tanh(out * 1.64)
    return (0.50 * softened / np.max(np.abs(softened))).astype("<f4")


if __name__ == "__main__":
    TARGET.mkdir(exist_ok=True, parents=True)
    for name in ["locked", "open"]:
        raw = render(name == "open")
        for ext, args in [("ogg", ["libvorbis", "-q:a", "7"]), ("mp3", ["libmp3lame", "-b:a", "192k"])]:
            subprocess.run(
                [os.environ.get("FFMPEG", "ffmpeg"), "-nostdin", "-y", "-loglevel", "error",
                 "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", *args,
                 "-fflags", "+bitexact", "-flags:a", "+bitexact", str(TARGET / (name + "." + ext))],
                input=raw.tobytes(), check=True,
            )
