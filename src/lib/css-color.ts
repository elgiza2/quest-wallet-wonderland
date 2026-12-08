export type RgbColor = readonly [number, number, number];

/** Resolve modern CSS colours (including oklch) through the browser's canvas. */
export function cssColorToRgb(color: string): RgbColor | null {
  if (typeof document === "undefined" || !color) return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = "rgba(0, 0, 0, 0)";
  context.fillStyle = color;
  context.clearRect(0, 0, 1, 1);
  context.fillRect(0, 0, 1, 1);
  const pixel = context.getImageData(0, 0, 1, 1).data;
  const red = pixel[0] ?? 0;
  const green = pixel[1] ?? 0;
  const blue = pixel[2] ?? 0;
  const alpha = pixel[3] ?? 0;
  return alpha > 0 ? [red, green, blue] : null;
}

export function cssColorToHex(color: string): string | null {
  const rgb = cssColorToRgb(color);
  if (!rgb) return null;
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}
