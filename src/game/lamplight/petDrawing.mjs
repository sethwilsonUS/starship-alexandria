// Shared by the vector artist and the in-game contact points. Logical
// coordinates in the right-facing 96px cel. The left-facing cel mirrors it.
// Six poses kneel or reach up, the next ten make a slow stroke and lift.
export function petDrawing(i, raised) {
  const bend = [0, 0.1, 0.29, 0.54, 0.79, 0.94][i] ?? 1;
  const angle = 2 * Math.PI * Math.max(0, i - 6) / 10;
  const brush = Math.sin(angle);
  const lift = (1 - Math.cos(angle)) / 2;
  return {
    bend, brush, lift,
    // Lean from the ankles when reaching over a high lip. The wrist
    // keeps the same arc, with both heels braced farther from the perch.
    brace: raised ? 15 * bend : 0,
    // As the wrist turns, close the fingers lightly and stroke back behind
    // the ear. The pause over the crown is shared by both poses.
    x: 49 + 32 * bend + 3 * brush,
    y: 66 - (raised ? 38 : 12) * bend - 3 * lift + 2 * Math.sin(Math.PI * bend),
    lampX: 20 - 4 * bend + 0.6 * brush,
    // Keep the full halo above tall shelves, even at the deepest crouch.
    lampY: 53 + (raised ? 2 : 3) * bend + lift,
  };
}
