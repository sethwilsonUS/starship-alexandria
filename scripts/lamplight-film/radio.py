"""Ride the receiver noise already present in the synchronized effects stem."""

import numpy as np


def radio(mix, effects):
    """Add a little more of the Earth receiver at 48 kHz, before encoding."""
    rate = 48_000
    start = round(4.97 * rate)
    stop = round(13.43 * rate)
    if len(mix) < stop or len(effects) < stop:
        raise ValueError("Missing part of the reading-room call")
    # Taper to zero at both ends. Work from the isolated effects to leave
    # the narration, performances, footsteps and score at their original level.
    length = stop - start
    hz = np.fft.rfftfreq(length, 1 / rate)
    response = np.interp(
        hz,
        [0, 650, 940, 1500, 2200, 3900, 5050, 6700],
        [0, 0, 0.52, 0.83, 1, 1, 0.50, 0],
    )
    receiver = np.fft.irfft(
        np.fft.rfft(effects[start:stop], axis=0) * response[:, None], n=length, axis=0
    )
    # Let the squelch breathe in the pauses. The final pitch sweep sits in
    # the gap before the ship answers and ends before the first consonant.
    time, gain = zip(
        (4.970, 0), (5.047, 0.56), (5.210, 0.60), (5.325, 0.20),
        (6.595, 0.20), (6.653, 0.38), (6.744, 0.2),
        (8.549, 0.20), (8.640, 0.38), (8.761, 0.20),
        (10.94, 0.20), (11.02, 0.38), (11.15, 0.20),
        (12.78, 0.20), (12.951, 0.50), (13.15, 0.53), (13.34, 0.38), (13.43, 0),
    )
    envelope = np.interp(np.arange(start, stop) / rate, time, gain)
    mix[start:stop] += receiver * envelope[:, None]
    return mix
