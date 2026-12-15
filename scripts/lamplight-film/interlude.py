"""Six Stops. Fourteen new bars in D-flat major for the exploration scenes.

The original project's instrument builder supplies the felt piano, bowed
strings, horns and choir. The opening five-note figure passes from the
harp to the viola. The high strings answer in the last four bars.
"""

from importlib.util import module_from_spec, spec_from_file_location

import numpy as np

RATE = 48000
BARS = [
    # Six stops and a two-bar break at dotted quarter = 60. Each row gives the bass,
    # harmony, six harp notes, and melody with a duration in eighth notes.
    ("Db2", "Ab3 Db4 F4", "Ab3 F4 Ab4 Eb4 Db4 F4", "Ab4:2 Db5:1 F5:2 Eb5:1"),
    ("C2", "Ab3 C4 Eb4", "Ab3 C4 Eb4 Ab4 C5 Eb4", "C5:3 Ab4:2 Eb4:1"),
    ("Bb1", "F3 Bb3 Db4", "F3 Db4 F4 Bb3 Db4 Ab4", "F4:2 Ab4:1 Db5:3"),
    ("Gb1", "Gb3 Bb3 Db4", "Gb3 Db4 F4 Gb4 Ab4 Db4", "Bb4:2 Ab4:1 Gb4:2 F4:1"),
    ("Eb2", "Gb3 Bb3 Eb4", "Bb3 Eb4 Gb4 Eb4 Bb4 Gb4", "Gb4:2 Bb4:1 Eb5:1 Db5:1 Bb4:1"),
    ("F2", "Ab3 Db4 F4", "Ab3 Db4 F4 Ab4 F4 Db5", "Ab4:2 Db5:1 F5:3"),
    ("Gb2", "Bb3 Db4 Gb4", "Bb3 Gb4 Db5 Ab4 Bb4 Db5", "Gb5:2 F5:1 Db5:2 Bb4:1"),
    ("Ab1", "Ab3 C4 Eb4", "Ab3 C4 Ab4 Eb4 Bb4 C5", "C5:2 Db5:1 Eb5:3"),
    ("Db2", "Ab3 Db4 F4", "Ab3 Db4 Eb4 F4 Ab4 Db5", "F5:3 Db5:2 Ab4:1"),
    # The locked chest and the tally. Leave the high register to the mechanism.
    ("Gb1", "Gb3 Bb3 Db4", "Gb3 Db4 F4 Gb4 Ab4 Db4", "Db4:4 Bb3:2"),
    ("Ab1", "Ab3 Db4 Eb4", "Ab3 Db4 Eb4 Ab4 Bb4 Eb4", "Eb4:3 C4:3"),
    ("Bb1", "Bb3 Db4 F4", "Bb3 F4 Db5 Ab4 F4 Db4", "Bb4:2 Db5:1 Ab5:2 F5:1"),
    # Let the five-note recovery bell carry the high line as the book opens.
    ("Eb2", "Bb3 Eb4 Gb4", "Bb3 Gb4 Bb4 Eb4 Gb4 Db5", "Gb4:3 Eb4:3"),
    ("Ab1", "Ab3 C4 Eb4", "Ab3 Eb4 Bb4 C5 Eb5 Ab4", "Ab4:2 C5:1 Eb5:2 Ab4:1"),
]
SPAN = 2 * len(BARS)


def play(project):
    spec = spec_from_file_location("instruments", project / "score/material.py")
    m = module_from_spec(spec)
    spec.loader.exec_module(m)
    # A second either side admits slow bow attacks and the reverb tail.
    m.END, m.N = SPAN + 2, (SPAN + 2) * RATE
    keys, harp, strings, bass, reply, chimes, drum = (m.Bus() for _ in range(7))
    for n, (root, chord, arp, phrase) in enumerate(BARS):
        t = 1 + 2 * n
        chord = chord.split()
        color = (0.7, 0.61, 0.73, 0.64, 0.79, 0.85, 0.91, 0.82, 0.73, 0.52, 0.58, 0.85, 0.95, 0.83)[n]
        for octaves, pan in [(0, -0.12), (1, 0.19)]:
            m.sustain(
                bass, t - 0.21, m.nn(root) + 12 * octaves, 2.14, color, pan, attack=0.54, tail=0.46, players=3
            )
        for i, note in enumerate(chord):
            pan = (0.3, -0.25, -0.54)[i]
            m.sustain(
                strings,
                t - 0.19 + 0.03 * i,
                note,
                2.14,
                color * (0.76 - 0.07 * i),
                pan,
                attack=0.56,
                tail=0.51,
            )
            if n in (2, 3, 6, 7, 12, 13):
                m.sustain(reply, t - 0.27, note, 2.09, color * 0.39, -pan, "choir", 0.91, 0.92, players=3)
            if i == 0:
                m.piano(keys, t + 0.055, note, 0.37 * color, 2.1, 0.04)
        m.piano(keys, t + 0.01, root, 0.49 * color + 0.24, 2.3, 0.07)
        for beat, note in enumerate(arp.split()):
            if n in (9, 10, 12) or (n < 4 and beat in (0, 3)):
                continue
            velocity = color * (0.6, 0.51, 0.48, 0.65, 0.49, 0.54)[beat]
            m.piano(harp, t + beat / 3, note, velocity, 0.94, -0.41, True)
            if n >= 6 and beat in (1, 4):
                m.piano(harp, t + (beat + 0.5) / 3, m.nn(note) + 12, 0.23, 0.72, 0.36, True)
        eighth = 0
        for step in phrase.split():
            note, count = step.split(":")
            duration = int(count) / 3
            at = t + eighth / 3
            velocity = (1 if eighth in (0, 3) else 0.76) * color
            m.piano(keys, at + 0.024, note, velocity + 0.04, duration + 0.78)
            if n >= 2 and n not in (9, 10, 12):
                lower = n < 6
                pitch = m.nn(note) - (12 if lower else 0)
                m.sustain(
                    strings,
                    at - 0.09,
                    pitch,
                    duration + 0.09,
                    0.93 * velocity,
                    0.22 if lower else -0.23,
                    "bow",
                    min(0.46, 0.39 * duration),
                    min(0.44, 0.40 * duration),
                    -12,
                    players=4,
                )
            if (eighth == 0 and n in (0, 2, 5, 6, 8)) or (eighth == 3 and n in (4, 11)):
                m.bells(chimes, at + 0.053, m.nn(note) + 12, 0.39, 1.17, -0.4 if n % 2 else 0.41, n < 4)
            eighth += int(count)
        assert eighth == 6
        if n in (0, 2, 4, 5, 7, 11, 13):
            m.sustain(reply, t - 0.12, chord[0], 1.91, color * 0.66, 0.23, "horn", 0.53, 0.48, -10, 3)
        for beat, strength in [(0, 0.57), (2, 0.24), (3, 0.41), (5, 0.28)]:
            if (n < 4 or n in (9, 10)) and beat != 0:
                continue
            fundamental = m.f0(root) * (1 if beat == 0 else 1.5)
            m.impact(
                drum, t + beat / 3 + 0.014, fundamental, color * strength, 0.63 if beat % 3 == 0 else 0.39
            )
    # Two room sizes. Keep the note attacks close and leave some air above
    # the choir and brass. Shape the last crescendo into A Second Page.
    orchestra = m.Bus().mix(strings, 8).mix(reply, 6.5)
    hall = m.Bus().mix(orchestra).mix(chimes, 8).mix(bass, -4).mix(drum, -6).reverb(4.3, 0.047)
    desk = m.Bus().mix(keys, -4).mix(harp, -1.8).mix(chimes, 4).reverb(2.61, 0.021)
    music = orchestra.mix(keys, -6).mix(harp, -2.4).mix(bass, 7).mix(chimes, 4.8).mix(drum, 1.2)
    music.mix(hall, -7.5).mix(desk, -9.3)
    music.tone(
        [
            (10, -45),
            (30, -13),
            (50, 0),
            (97, 1.3),
            (335, -1.5),
            (990, -1.6),
            (1950, 0.45),
            (3230, 3.7),
            (4700, 4.1),
            (7800, 3.5),
            (14200, -3),
            (20000, -28),
        ]
    )
    music.envelope(
        [
            (0, 0.5),
            (2, 1),
            (4, 0),
            (7, 1.1),
            (9, 0.1),
            (12, 0.65),
            (14, 1.6),
            (16, 0),
            (17, -0.65),
            (20, -0.2),
            (22, -1.1),
            (22.82, -1.5),
            (23, -5.2),
            (23.34, -4.2),
            (24, 0.9),
            (25, 0.44),
            (25.46, -1),
            (26.37, -0.95),
            (27, 0.4),
            (28, 0.3),
        ]
    )
    signal = music.signal.T
    signal *= m.amp(-19.55) / m.rms(signal[RATE:-RATE])
    return (0.81 * np.tanh(signal / 0.81)).astype("<f4")


def extend(project, original):
    """Join at the dominant before bar 16, retaining the full voice performances."""
    added = play(project)
    join = 30 * RATE
    extra = SPAN * RATE
    before, after = int(0.47 * RATE), int(0.035 * RATE)
    out = np.empty((len(original) + extra, 2), dtype="<f4")
    out[: join + after] = original[: join + after]
    out[join + extra - before :] = original[join - before :]
    out[join + after : join + extra - before] = added[RATE + after : RATE + extra - before]
    fade = np.linspace(0, np.pi / 2, before + after, dtype="<f4")[:, None]
    left, right = np.cos(fade), np.sin(fade)
    out[join - before : join + after] = (
        original[join - before : join + after] * left + added[RATE - before : RATE + after] * right
    )
    out[join + extra - before : join + extra + after] = (
        added[extra + RATE - before : extra + RATE + after] * left
        + original[join - before : join + after] * right
    )
    return out


def shelf_contact():
    """Leather on wood. A quiet scrape, the resonant board and a softer settling tap."""
    rng = np.random.default_rng(2145)
    t = np.arange(RATE) / RATE - 5 / 30
    u = np.maximum(t, 0)
    # The room takes the edge off the impact. The short rubbing sound
    # leads contact by five frames as the leather slides into the gap.
    f = np.fft.rfftfreq(len(t), 1 / RATE)

    def grain(cutoff):
        white = np.fft.rfft(rng.standard_normal(len(t)))
        noise = np.fft.irfft(white * (f / (f + 250)) / (1 + (f / cutoff) ** 3))
        return noise / noise.std()

    press = 1 - np.exp(-u / 0.0015)
    body = sum(
        gain * np.sin(2 * np.pi * hz * u) * np.exp(-u / decay)
        for gain, hz, decay in [(1, 121, 0.051), (0.62, 208, 0.047), (0.43, 319, 0.027), (0.22, 572, 0.019)]
    )
    sound = press * (body + 0.62 * grain(1320) * np.exp(-u / 0.027))
    sound += 0.145 * grain(2290) * np.exp(-(((t + 0.047) / 0.044) ** 2))
    sound += 0.13 * np.roll(sound, round(RATE * 0.146))
    stereo = np.column_stack([sound + 0.14 * np.roll(sound, 1163), sound + 0.12 * np.roll(sound, 1649)])
    return stereo / np.max(abs(stereo))
