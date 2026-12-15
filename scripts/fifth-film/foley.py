"""Red silk. A through-composed track of Foley, in stereo at 48 kHz."""

import subprocess
import wave
from pathlib import Path

import numpy as np

rate = 48000
rng = np.random.default_rng(2411)
mix = np.zeros((15 * rate, 2))
pi = np.pi


def span(d):
    return np.arange(round(d * rate)) / rate


def ease(t, start, end):
    u = np.clip((t - start) / (end - start), 0, 1)
    return u * u * (3 - 2 * u)


def send(at, signal, db, pan=0):
    i = round(at * rate)
    p = pi * (0.25 + 0.25 * pan)
    gain = signal * 10 ** (db / 20)
    mix[i : i + len(signal), 0] += gain * np.cos(p)
    mix[i : i + len(signal), 1] += gain * np.sin(p)


def noise(t, low, high):
    f = np.fft.rfftfreq(len(t), 1 / rate)
    curve = np.interp(f, [0, 0.56 * low, low, high, 1.63 * high], [0, 0, 1, 1, 0])
    n = np.fft.irfft(np.fft.rfft(rng.normal(size=len(t))) * curve, n=len(t))
    return n / n.std()


def scrape(at, d, low, high, rise, decay, db, pan=0):
    t = span(d)
    env = (1 - np.exp(-t / rise)) * np.exp(-t / decay) * ease(t, d, d * 0.77)
    send(at, noise(t, low, high) * env, db, pan)


def strike(at, d, modes, db, pan=0):
    t = span(d)
    wave = sum(g * np.sin(2 * pi * f * t) * np.exp(-t / damp) for f, damp, g in modes)
    send(at, wave * ease(t, 0, 0.00088) * ease(t, d, d * 0.78), db, pan)


def track():
    # Aboard, no music. A low pulse in the machinery gives way to the sea.
    t = span(3.28)
    motor = sum(a * np.sin(2 * pi * f * t) for a, f in [(1, 69.3), (0.5, 138.7), (0.23, 207), (0.07, 600)])
    send(0, (motor + 0.5 * noise(t, 71, 188)) * ease(t, 0, 0.22) * ease(t, 3.28, 2.87), -35)
    # Thumb, grain of the paper and then the rising rasp of silk.
    scrape(0.22, 0.44, 177, 1290, 0.041, 0.16, -29, -0.21)
    scrape(0.325, 0.49, 1713, 3910, 0.033, 0.12, -37, -0.26)
    t = span(1.98)
    close = ease(t, 0, 0.88) * ease(t, 1.95, 1.29)
    scrape_speed = 0.73 + 0.12 * noise(t, 2, 21) + 0.125 * np.cos(2 * pi * 3 * t)
    send(0.32, close * scrape_speed * (noise(t, 1016, 2940) + 0.234 * noise(t, 3145, 6370)), -37, 0.15)
    # Tension coming on, then a quiet wooden tick.
    strike(2.25, 0.4, [(335, 0.029, 0.42), (615, 0.021, 0.29), (1311, 0.034, 0.14)], -21, 0.04)
    scrape(2.248, 0.1, 434, 3582, 0.001, 0.012, -26, 0.08)
    # The blind pulley clicks faster in the middle of the pull.
    wood = [(208, 0.021, 0.64), (511, 0.021, 0.29), (733, 0.016, 0.1), (1408, 0.011, 0.17)]
    for n in range(14):
        at = 3.408 + 1.60 * np.arccos(1 - 2 * n / 13) / pi
        scrape(at, 0.105, 960, 3210, 0.001, 0.018, -34, 0.1)
        strike(
            at, 0.12, [(f * rng.uniform(0.95, 1.06), d, g) for f, d, g in wood], -35 + rng.uniform(-2, 2), 0.1
        )
    scrape(3.32, 1.8, 122, 623, 0.35, 1.1, -28, 0.14)
    scrape(3.6, 1.5, 871, 2182, 0.39, 1, -33, 0.11)
    scrape(5.116, 0.18, 280, 2110, 0.003, 0.028, -26, 0.07)
    strike(5.115, 0.24, wood, -19, 0.065)
    strike(5.179, 0.26, wood, -25, 0.06)
    # Water under the hull and the open air above the island.
    for sign in [-1, 1]:
        t = span(10.82)
        slow = 0.68 + 0.22 * np.cos(2 * pi * (0.24 * t + sign * 0.053)) + 0.093 * np.cos(2 * pi * 0.78 * t)
        air = noise(t, 138, 403) * 0.84 + noise(t, 512, 980) * 0.24 + noise(t, 1258, 3016) * 0.19
        send(2.86, slow * air * ease(t, 0, 2.9) * ease(t, 10.8, 9.1), -36, 0.84 * sign)
    # The distant engine crosses left to right. Same D-flat as the opening.
    t = span(5.36)
    u = ease(t, 0, 1.2) * ease(t, 5.32, 3.7)
    dip = 1 - 0.81 * ease(t, 1.78, 2.67) * ease(t, 3.65, 2.8)
    phase = np.cumsum(2 * pi * 69.296 * (1.09 - 0.18 * ease(t, 0.56, 4.9))) / rate
    harmonics = sum(
        a * np.sin(phase * h) for a, h in [(1, 1), (0.54, 1.5), (0.38, 2.008), (0.21, 4), (0.07, 8.02)]
    )
    wash = noise(t, 89, 244) * 0.31 + noise(t, 1209, 2400) * 0.071
    send(5.33, u * (dip * harmonics + wash), -24, -0.87 + 0.87 * 2 * ease(t, 0.63, 4.72))
    # The only hurry in the piece. Six steps and a separate metallic knock.
    for i in range(6):
        at = 11.976 + 0.173 * i
        pan = 0.54 - 0.04 * i
        scrape(at, 0.18, 122, 600, 0.003, 0.027, -32 + i * 0.87, pan)
        scrape(at + 0.017, 0.083, 713, 1310, 0.009, 0.027, -38 + i * 0.8, pan)
        strike(at, 0.178, [(107, 0.035, 1), (206, 0.018, 0.32)], -30 + i * 0.92, pan)
    strike(
        13.473,
        0.638,
        [(397, 0.024, 0.46), (742, 0.044, 0.58), (1938, 0.071, 0.39), (3828, 0.077, 0.23)],
        -17,
        0.26,
    )
    strike(13.437, 0.205, wood, -15, 0.26)
    scrape(13.47, 0.135, 316, 3214, 0.001, 0.016, -22, 0.26)
    strike(13.541, 0.368, [(411, 0.036, 0.53), (749, 0.033, 0.44), (1938, 0.061, 0.39)], -26, 0.26)
    # The opening call's A-flat to D-flat receiver signal in miniature.
    scrape(13.697, 0.23, 341, 1896, 0.003, 0.029, -28, -0.12)
    scrape(13.714, 0.54, 865, 2800, 0.016, 0.149, -25, -0.15)
    for start, f in [(13.754, 830.609), (13.848, 1108.73)]:
        t = span(0.13)
        send(start, np.sin(2 * pi * f * t) * ease(t, 0, 0.012) * ease(t, 0.13, 0.061), -27, -0.11)
    # The very same page turn used at the desk, on the other end of the call.
    recording = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            "public/game-assets/audio/cues/page-turn-2.ogg",
            "-ar",
            str(rate),
            "-ac",
            "1",
            "-f",
            "f32le",
            "-",
        ]
    )
    source = np.frombuffer(recording, dtype="<f4").astype(float)
    t = span(0.84)
    leaf = np.interp(np.arange(len(t)), np.linspace(0, len(t), len(source)), source)
    send(14.103, leaf * ease(t, 0, 0.013) * ease(t, 0.84, 0.711) / np.max(abs(leaf)), -13, -0.07)


if __name__ == "__main__":
    track()
    dry = mix.copy()
    for lag, amount in [(0.014, 0.077), (0.025, -0.055), (0.043, 0.061), (0.053, 0.041), (0.089, 0.019)]:
        i = round(lag * rate)
        mix[i:] += amount * dry[:-i, ::-1]
    mix *= 0.63 / np.max(np.abs(mix))
    assert len(mix) == 720000 and np.isfinite(mix).all()
    with wave.open(str(Path(".asset-cache/fifth/film/red-silk.wav")), "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(np.rint(mix * 32767).astype("<i2").tobytes())
