// Coordinates in the ferry's 960 × 540 view. The same exposure and blocking
// are used in the miniature, the letter and the reverse shot of Red silk.
export const windows = [258, 348, 438, 528, 618];

export function lampPosition(distance: number) {
  const x = 618 + 166 * Math.max(0, Math.min(1, distance));
  const stair = Math.max(0, Math.min(1, (x - 680) / 72));
  const y = 246 + stair * 46 - Math.sin(stair * Math.PI * 8) ** 2 * 3.5;
  return { x, y, visible: Math.min(1, Math.max(0, (775 - x) / 12)) };
}

// One smooth turn in just over nineteen seconds. Only the intact side
// of the lamp casts a beam. Keep its lower edge above the windows.
export function beaconSweep(seconds: number, still: boolean) {
  const phase = still ? 0.27 : seconds * 0.33;
  return {
    tilt: 0.045 + 0.073 * Math.sin(phase),
    brightness: Math.max(0, 0.24 + 0.32 * Math.cos(phase)),
  };
}

export function procession(seconds: number) {
  const t = seconds % 32;
  if (t < 10 || t >= 26) return 0;
  if (t < 15) return (t - 10) / 5;
  return Math.min(1, (26 - t) / 3);
}

export function illuminate(
  c: CanvasRenderingContext2D, distance: number, seconds: number, count = 5, beam = false,
) {
  c.save();
  if (beam) {
    const { tilt, brightness } = beaconSweep(seconds, false);
    c.save();
    c.translate(1080, 137);
    c.rotate(Math.PI + tilt);
    const haze = c.createLinearGradient(0, 0, 1080, 0);
    haze.addColorStop(0, '#ffe7a7');
    haze.addColorStop(1, '#ceeaff00');
    c.fillStyle = haze;
    c.globalAlpha = brightness * 0.55;
    if (brightness > 0) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(1140, -46);
      c.lineTo(1140, 43);
      c.fill();
    }
    c.restore();
  }
  for (const [i, home] of windows.slice(0, count).entries()) {
    const { x, y, visible } = i === 4 ? lampPosition(distance) : { x: home, y: 246, visible: 1 };
    if (!visible) continue;
    c.save();
    c.globalAlpha = visible;
    c.beginPath();
    c.rect(0, 0, 770, 540);
    c.clip();
    const glow = c.createRadialGradient(x, y, 3, x, y, 60);
    glow.addColorStop(0, '#fff4b5');
    glow.addColorStop(0.25, '#ff9f37a9');
    glow.addColorStop(1, '#ff661000');
    c.fillStyle = glow;
    c.fillRect(x - 60, y - 60, 120, 120);
    const seated = Math.max(0, 1 - Math.abs(x - home) / 16);
    if (seated) {
      c.globalAlpha = seated;
      c.fillStyle = '#d5762b';
      c.fillRect(home - 15, 220, 30, 43);
      c.fillStyle = '#ffe188';
      for (const dx of [-14, 2]) {
        c.fillRect(home + dx, 221, 12, 11);
        c.fillRect(home + dx, 235, 12, 27);
      }
      c.fillStyle = '#ffd881';
      c.fillRect(home - 18, 265, 36, 2);
    }
    c.globalAlpha = visible;
    c.strokeStyle = '#764321';
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(x, y - 8, 5, Math.PI, 2 * Math.PI);
    c.stroke();
    c.fillStyle = '#88431f';
    c.fillRect(x - 7, y - 8, 14, 19);
    c.fillStyle = '#fffed0';
    c.fillRect(x - 6, y - 6, 12, 15);
    // Dark gaps come from the wave field, not a second upside-down window.
    for (let j = 0; j < 46; j++) {
      const t = j / 46;
      const wave = Math.sin(j * 31.5 + i * 29 + seconds * 1.6);
      const dx = Math.cos(j * 4.19 + i * 0.93 + seconds * 1.8);
      const width = (14 + 13 * wave + 11 * dx * dx) * (0.65 + seated * 0.45);
      c.globalAlpha = visible * (1 - t) ** 1.45 * (0.84 + dx * 0.14);
      c.fillStyle = j % 3 ? '#ffb550' : '#fff2ae';
      c.fillRect(x - width / 2 + dx * (6 + 24 * t), 322 + 3.86 * j + wave * 2,
        width, (1.4 + 2 * dx * dx) * (1 - t * 0.6));
    }
    c.restore();
  }
  c.restore();
}
