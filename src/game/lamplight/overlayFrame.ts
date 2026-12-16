/**
 * Phaser still zooms zero-scroll objects about the centre of the camera.
 * Centre a logical frame there so weather keeps its spacing and the vignette
 * reaches the edges. Temporary cinematic zoom still applies to both.
 */
export function overlayFrame(camera: { width: number; height: number }, density: number) {
  const width = camera.width / density;
  const height = camera.height / density;
  return { width, height, left: (camera.width - width) / 2, top: (camera.height - height) / 2 };
}
