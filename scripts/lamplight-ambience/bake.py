"""Original circular sound beds. Rebuild with Python 3, NumPy and FFmpeg with libvorbis/libmp3lame."""
from pathlib import Path
import subprocess

import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'public/lamplight/ambience'
OUT.mkdir(parents=True, exist_ok=True)
RATE = 24000
DURATION = 24
N = RATE * DURATION
t = np.arange(N) / RATE
f = np.fft.rfftfreq(N, 1 / RATE)
tau = np.pi * 2


def breath(cycles, offset=0):
    return .5 + .5 * np.sin(t * tau * cycles / DURATION + offset)


def wind(center, width):
    # Randomize phases in the spectrum of a periodic signal. No splice in the middle.
    phase = rng.uniform(0, tau, f.size)
    spectrum = np.exp(-.5 * ((f - center) / width)**2 + 1j * phase)
    spectrum[f < 43] = 0
    wave = np.fft.irfft(spectrum, N)
    return wave / np.std(wave)


def resonance(start, pitch, decay, partials=(1, 2.72, 4.12), attack=.012):
    u = np.mod(t - start, DURATION)
    env = (1 - np.exp(-u / attack)) * np.exp(-u / decay)
    return env * sum(np.sin(tau * pitch * ratio * u) / ratio for ratio in partials)


def harbor():
    swell = breath(4) * .57 + breath(5, .4) * .43
    water = wind(124, 83) * (.49 + .57 * swell)
    water += wind(560, 430) * (.15 + .54 * swell**2)
    water += wind(2300, 1100) * (.03 + .21 * breath(4, -.94)**4)
    # A buoy on a long chain, out past the last pilings.
    for beat, strength in [(2.1, 1), (3.46, .55), (15.7, .81)]:
        water += strength * resonance(beat, 328, 1.8)
        water += .42 * strength * resonance(beat + .04, 329.6, 1.65)
    for _ in range(95):
        water += .37 * resonance(rng.uniform(0, DURATION), rng.uniform(480, 1200), .052)
    return water


def theatre():
    # Air moving the curtain, the stage settling, and a string resonating in the pit.
    hall = wind(96, 34) * .52 + wind(498, 207) * (.08 + .25 * breath(3)**3)
    hall += .07 * wind(1200, 850) * breath(7)
    for beat, pitch in [(2, 146.83), (7.4, 220), (16.3, 110)]:
        note = resonance(beat, pitch, 2.75, (1, 2.003, 3, 4.007), .45)
        hall += .85 * note + .42 * np.roll(note, 2530) + .19 * np.roll(note, 5377)
    for beat in (10, 10.19, 10.28, 10.314, 21, 21.1):
        creak = resonance(beat, rng.uniform(180, 238), .12, (1, 2.04, 3.13, 4.01))
        hall += .5 * creak + .21 * np.roll(creak, 4307)
    return hall


def observatory():
    summit = (.35 + .4 * breath(2, .3)) * wind(170, 95)
    summit += (.1 + .38 * breath(3, .6)) * wind(542, 110)
    summit += .23 * breath(5)**3 * wind(1170, 62)
    summit += .28 * breath(2, 1.8) * wind(76, 2)
    for beat in (1, 7.73, 8, 17.4, 21.8):
        tick = resonance(beat, rng.uniform(1250, 2050), .128, (1, 1.53))
        summit += tick * .45 + .21 * np.roll(tick, 6114)
    return summit


def caravan():
    air = .42 * wind(170, 111) + wind(343, 222) * (.11 + .3 * breath(3))
    air += wind(1500, 730) * (.1 + .12 * breath(4, .6)) * breath(7)
    # Brass hung over the guest hall and a loose awning in the wind.
    for beat, pitch in [(3.33, 587), (3.6, 880), (4.8, 659), (13, 440), (13.34, 587), (18.7, 880)]:
        air += .68 * resonance(beat, pitch, .71, (1, 1.012, 2.43, 4.13))
    for beat in (1.49, 6.6, 11.5, 12.1, 15.7, 21.3):
        air += .56 * wind(212, 94) * np.exp(-((t - beat) / .14)**2)
    return air


for index, synth in enumerate((harbor, theatre, observatory, caravan)):
    rng = np.random.default_rng(2071 + index)
    wave = synth()
    wave *= .031 / np.std(wave)
    # A restrained diffuse stereo field keeps the center clear for speech and footfalls.
    spread = .006 * wind(680, 540)
    bed = np.stack([wave + spread, wave - spread], axis=1)
    assert np.max(np.abs(bed)) < .4
    for ext, codec in [('ogg', 'libvorbis'), ('mp3', 'libmp3lame')]:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2',
                        '-i', '-', '-fflags', '+bitexact', '-c:a', codec, '-b:a', '64k',
                        str(OUT / f'{synth.__name__}.{ext}')], input=bed.astype('<f4').tobytes(), check=True)
