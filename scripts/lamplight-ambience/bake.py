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


def wash(at, center, width, attack, fall):
    """A short noise event, wrapped into the same period as the room tone."""
    u = np.mod(t - at, DURATION)
    return wind(center, width) * (1 - np.exp(-u / attack)) * np.exp(-u / fall)


def echoes(wave, delays):
    return wave + sum(level * np.roll(wave, round(delay * RATE)) for delay, level in delays)


def school():
    # Wind around the eaves, with maple leaves brushing along the locker vents.
    hall = wind(150, 78) * (.4 + .23 * breath(3)) + wind(435, 185) * .16
    hall += wind(1440, 760) * (.03 + .17 * breath(4, 1)**3)
    events = np.zeros(N)
    # Resonance of a locker door moving on its hinge, then its dangling latch.
    for beat, level in [(2.4, .9), (3.65, .46), (16.5, .63)]:
        events += level * (resonance(beat, 168, .27, (1, 1.79, 2.26, 3.33)) +
                           .49 * wash(beat, 480, 270, .006, .1))
        events += level * .41 * resonance(beat + .09, 972, .37, (1, 1.055, 2.13))
    # Two soft chimes from the old passing bell, not a timed gameplay signal.
    for beat, pitch in [(8, 659.25), (8.77, 493.88)]:
        events += .74 * resonance(beat, pitch, 1.14, (1, 1.003, 2.015, 3.58), .036)
    return hall + echoes(events, [(.091, .3), (.138, .23), (.21, .13), (.31, .08)])


def library():
    # Soft ventilation and a slow wall clock, damped by a roomful of paper.
    room = wind(97, 24) * .43 + wind(281, 110) * (.18 + .13 * breath(2))
    room += wind(861, 284) * (.034 + .07 * breath(5, 1.2))
    for beat in range(0, DURATION, 2):
        room += .36 * resonance(beat + .1, 1030, .038, (1, 1.93), .003)
        room += .28 * resonance(beat + 1.1, 862, .035, (1, 1.79), .003)
    for beat in (2.63, 8.29, 17.6, 18.25):
        # Paper curls, brushes its neighbor, then settles under a fingertip.
        room += .32 * wash(beat, 1820, 860, .082, .26)
        room += .35 * wash(beat + .31, 635, 373, .02, .118)
        room += .34 * resonance(beat + .4, 183, .096, (1, 2.21))
    for beat in (12.2, 22.1):
        room += .6 * resonance(beat, 124, .19, (1, 2.13, 3.58))
        room += .39 * wash(beat, 390, 224, .009, .15)
        room += .32 * resonance(beat + .24, 338, .14, (1, 2.58))
    return room


def rec():
    # Slow pool slosh under the springy hardwood bounce from the gym.
    pool = .44 * wind(167, 91) + (.1 + .21 * breath(7)) * wind(521, 266)
    pool += .12 * wind(1780, 1030) * breath(4, .9)
    splash = np.zeros(N)
    for _ in range(36):
        beat = rng.uniform(0, DURATION)
        splash += .39 * resonance(beat, rng.uniform(640, 1560), .087, (1, 1.54), .014)
    for beat in (4.1, 15.6, 21.9):
        splash += .45 * wash(beat, 830, 570, .045, .35)
    for i, beat in enumerate((8.46, 9.27, 9.95, 10.5, 10.93, 11.24, 11.44)):
        gain = 1.35 * .79**i
        splash += gain * (resonance(beat, 98, .108, (1, 1.69, 2.08), .005) +
                          .49 * resonance(beat, 225, .065, (1, 2.28), .006) +
                          .48 * wash(beat, 477, 342, .003, .045))
    return pool + echoes(splash, [(.057, .46), (.098, .31), (.15, .23), (.29, .15), (.43, .095)])


def depot():
    # Rain on the train shed. A fading whistle carries across the valley.
    rain = wind(156, 97) * .41 + wind(1200, 940) * (.13 + .1 * breath(4))
    rain += wind(3390, 790) * .068
    rail = wind(81, 29) * (.08 + .31 * breath(2, .4))
    for beat in (1.28, 1.39, 6.7, 13.6, 19.7, 21.48):
        rail += .36 * resonance(beat, 424, .24, (1, 1.74, 2.88))
        rail += .3 * resonance(beat, 91, .18)
    rail += .47 * wash(4.3, 1573, 686, .27, .75)
    for beat, length in ((11.05, 1.5), (13.25, .7)):
        u = np.mod(t - beat, DURATION)
        envelope = (1 - np.exp(-u / .27)) * np.exp(-((u - length * .58) / (length * .63))**2)
        for pitch in (220.4, 261.6, 329.6):
            cycles = pitch * (u + .006 * (1 - np.exp(-u / .4)))
            rail += .32 * envelope * np.sin(tau * cycles)
    return rain + echoes(rail, [(.18, .31), (.55, .19), (.84, .08)])


for index, synth in enumerate((harbor, theatre, observatory, caravan, school, library, rec, depot)):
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
