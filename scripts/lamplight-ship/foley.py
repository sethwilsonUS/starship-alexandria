"""Eight original, mono ship sounds. Render locally with NumPy and FFmpeg."""

import hashlib
import json
import os
from pathlib import Path
import subprocess

import numpy as np

RATE = 48_000
TARGET = Path(__file__).resolve().parents[2] / "public/lamplight/ship-sounds"

# The same panel of oak is audible under several of the crew's tools.
OAK = [(144, .42, .034), (283, .27, .018), (472, .36, .026), (872, .13, .012)]
BRASS = [(872, .30, .052), (1856, .33, .027), (2810, .21, .022), (4500, .12, .015)]
SPRING = [(350, .23, .029), (1192, .34, .018), (2285, .19, .011), (5690, .11, .007)]


class Room:
    def __init__(self, length, seed):
        self.out = np.zeros(round(length * RATE))
        self.rng = np.random.default_rng(seed)

    def window(self, at, duration):
        first = round(at * RATE)
        part = self.out[first:first + round(duration * RATE)]
        return part, np.arange(len(part)) / RATE

    def ring(self, at, modes, gain, pitch=1, sustain=1):
        # Excite a handful of inharmonic modes, each with its own damping.
        part, t = self.window(at, 7 * sustain * max(tau for _, _, tau in modes))
        shape = gain * (1 - np.exp(-t * 12_000))
        for freq, level, tau in modes:
            part += level * shape * np.exp(-t / (tau * sustain)) * np.sin(2 * np.pi * pitch * freq * t)

    def rub(self, at, duration, gain, low, high, attack=.001, decay=.016):
        # Noise through a soft bandpass. Longer attacks give a body to paper
        # and cloth, short ones carry the initial contact of two hard surfaces.
        part, t = self.window(at, duration)
        f = np.fft.rfftfreq(len(t), 1 / RATE)
        transfer = np.interp(f, [0, low * .4, low, high, high * 1.6], [0, 0, 1, 1, 0])
        band = np.fft.irfft(np.fft.rfft(self.rng.normal(size=len(t))) * transfer, n=len(t))
        band /= np.sqrt(np.mean(band * band))
        taper = np.minimum(1, (t[-1] - t) / .01)
        part += gain * band * (1 - np.exp(-t / attack)) * np.exp(-t / decay) * taper

    def finish(self, rms, large=False):
        # Early reflections arrive later in the two domes and on the Bridge.
        dry = self.out.copy()
        for delay, gain in [(.009, .082), (.014, -.065), (.022, .055), (.034, .042), (.052, -.021)]:
            n = round(delay * RATE * (1.9 if large else 1))
            self.out[n:] += dry[:-n] * gain
        self.out[-2400:] *= np.linspace(1, 0, 2400)
        # Match short-term loudness across rooms and limit individual peaks.
        signal = self.out * (rms / np.sqrt(np.mean(self.out ** 2)))
        return (.48 * np.tanh(signal / .48)).astype("<f4")


def wren():
    room = Room(1.84, 1887)
    # A train of brass wheels coasts to rest. Under the teeth, the last
    # half-turn of the governor sings as it slows. The catch falls twice.
    part, t = room.window(.04, 1.33)
    rate = 1000 * np.exp(-t * 1.35) + 380
    angle = 2 * np.pi * np.cumsum(rate) / RATE
    part += .028 * np.sin(np.pi * t / 1.33) ** 2 * (np.sin(angle) + .5 * np.sin(2.05 * angle))
    for i in range(15):
        at = .044 + .041 * i + .003 * i ** 2
        gain = (.58 + .20 * (i % 2)) * (1 - i * .028)
        room.ring(at, BRASS, gain * .65, 1.11 + room.rng.uniform(-.02, .02), .22)
        room.rub(at, .055, gain * .21, 720, 4800, .0004, .006)
    for at, gain in [(1.38, .65), (1.462, .22)]:
        room.ring(at, SPRING, gain, sustain=.54)
        room.ring(at + .005, OAK, .46 * gain)
    return room.finish(.058, large=True)


def frame():
    room = Room(2.08, 2018)
    # As a seal shifts against its housing, the slips quicken and then
    # separate. A long, faint pair of glass resonances outlasts the strain.
    glass = [(674, .23, .32), (683, .14, .22), (1310, .13, .13), (2228, .08, .094)]
    rib = [(176, .56, .028), (320, .29, .021), (588, .13, .016), (913, .058, .009)]
    room.rub(.02, 1.62, .16, 110, 510, .32, .43)
    for i, at in enumerate([.13, .238, .316, .381, .432, .476, .51, .536, .557, .577, .606,
                             .642, .688, .746, .824, .911, 1.079]):
        gain = .26 + .65 * np.sin(np.pi * (i + 1) / 18)
        room.ring(at, rib, gain * .58, .96 + room.rng.uniform(-.026, .023), .69)
        room.rub(at, .08, .095 * gain, 210, 1440, .001, .015)
    room.ring(.438, glass, .18, sustain=.55)
    room.ring(1.082, glass, .15, .993, .41)
    return room.finish(.079)


def paper():
    room = Room(1.39, 1910)
    # A loose corner lifts twice. A wave of fine crackles travels along
    # the bending edge and ends at the brass weight.
    for at, width, gain in [(.04, .34, .54), (.26, .58, 1)]:
        room.rub(at, width, .132 * gain, 260, 1670, width * .19, width * .34)
        room.rub(at + .035, width, .061 * gain, 1980, 6740, width * .24, width * .29)
        for t in room.rng.uniform(at + .048, at + width * .84, 65):
            room.rub(t, .025, gain * room.rng.uniform(.03, .16), 690, 5160, .0006, .004)
    room.rub(.805, .21, .12, 160, 1720, .006, .04)
    room.ring(.841, BRASS, .18, .84, .66)
    room.ring(.847, OAK, .29)
    return room.finish(.048, large=True)


def plates():
    room = Room(1.56, 2026)
    china = [(777, .39, .088), (1412, .4, .107), (2580, .21, .047), (4412, .14, .029)]
    # A plate slips against another, the stack settles and damps the rims.
    room.rub(.05, .47, .084, 230, 1880, .09, .17)
    for at, gain, pitch in [(.34, .54, 1.084), (.437, .24, 1.021), (.715, .71, .97),
                            (.748, .38, 1.039), (.876, .24, .99), (.936, .12, 1.062)]:
        room.rub(at, .052, gain * .21, 1200, 5840, .0002, .009)
        room.ring(at, china, gain * .74, pitch, .62)
        room.ring(at + .006, china, gain * .38, pitch * 1.028, .33)
    room.ring(.726, OAK, .42)
    room.rub(.618, .14, .092, 324, 2175, .02, .086)
    room.rub(.809, .17, .079, 395, 1644, .005, .041)
    return room.finish(.055)


def clasp():
    room = Room(1.08, 1918)
    # Leather stretches under a spring hinge, then the brass tongue and
    # the felt-lined lid come to rest at slightly different moments.
    room.rub(.024, .55, .14, 197, 800, .11, .21)
    room.rub(.18, .32, .065, 1060, 3200, .04, .14)
    room.ring(.315, SPRING, .32, 1.28)
    room.ring(.49, SPRING, .69, .83)
    room.ring(.518, BRASS, .8, .89, .86)
    room.rub(.519, .096, .25, 1670, 5100, .0004, .008)
    room.ring(.528, OAK, .81, 1.26)
    room.ring(.584, BRASS, .18)
    return room.finish(.069)


def ratchet():
    room = Room(1.69, 1914)
    # Red backs the tool off twice, catching on progressively fewer teeth.
    for start, n in [(.05, 10), (.842, 6)]:
        room.rub(start, .54, .088, 310, 2410, .06, .19)
        at = start
        for i in range(n):
            at += .039 + .018 * np.cos(i * 2 * np.pi / n) + room.rng.uniform(-.004, .004)
            room.ring(at, SPRING, .42, room.rng.uniform(.94, 1.06), .64)
            room.rub(at, .043, .16, 550, 5370, .0004, .004)
        room.ring(at + .064, OAK, .72, 1.49)
        room.ring(at + .078, BRASS, .33, .68, .52)
    return room.finish(.061)


def radio():
    room = Room(1.35, 1961)
    # An empty carrier opens, wavers, then cuts off. No spoken message.
    room.ring(.084, OAK, .32, 1.81)
    room.rub(.096, .22, .16, 590, 3180, .003, .052)
    room.rub(.113, .63, .14, 530, 2440, .11, .29)
    room.rub(.532, .24, .17, 1200, 3720, .08, .15)
    room.ring(.774, OAK, .4, 1.84)
    room.ring(.778, SPRING, .2, .92)
    return room.finish(.037, large=True)


def thimble():
    room = Room(1.27, 1848)
    cap = [(1262, .27, .031), (2707, .32, .032), (4121, .13, .016), (5960, .07, .006)]
    for at, gain in [(.08, 1), (.703, .78)]:
        room.ring(at, cap, gain, sustain=.61)
        room.ring(at + .003, OAK, gain * .54, 1.18)
        room.rub(at + .057, .42, gain * .071, 980, 4380, .051, .115)
        room.rub(at + .116, .27, gain * .109, 264, 1260, .026, .067)
    return room.finish(.052, large=True)


if __name__ == "__main__":
    TARGET.mkdir(exist_ok=True, parents=True)
    clips = []
    for take in [wren, frame, paper, plates, clasp, ratchet, radio, thimble]:
        audio = take()
        for ext, encoder in [("ogg", ["libvorbis", "-q:a", "5"]), ("mp3", ["libmp3lame", "-b:a", "160k"])]:
            path = TARGET / (take.__name__ + "." + ext)
            subprocess.run(
                [os.environ.get("FFMPEG", "ffmpeg"), "-nostdin", "-y", "-loglevel", "error",
                 "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", *encoder,
                 "-fflags", "+bitexact", "-flags:a", "+bitexact", str(path)],
                input=audio.tobytes(), check=True,
            )

            clips.append(dict(file=path.name, bytes=path.stat().st_size,
                              sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    manifest = {
        "origin": "Original synthesized ship Foley for Starship Alexandria",
        "license": "MIT (see LICENSE at the project root)",
        "source": "scripts/lamplight-ship/foley.py",
        "sourceSha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "recipe": "python3 scripts/lamplight-ship/foley.py",
        "reference": "NumPy 2.5.5 and FFmpeg 9.0.2, libvorbis and libmp3lame, mono at 48000 Hz",
        "clips": clips,
    }
    (TARGET / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
