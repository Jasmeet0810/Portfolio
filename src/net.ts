export type Layer = { nIn: number; nOut: number; w: Float32Array; b: Float32Array };
const SHAPES: [number, number][] = [[784, 128], [128, 64], [64, 10]];

/** Weight file: for each layer, a float32 scale, float32 biases, then int8 weights. */
export function parseNet(buf: ArrayBuffer): Layer[] {
  const view = new DataView(buf);
  let at = 0;
  return SHAPES.map(([nIn, nOut]) => {
    const scale = view.getFloat32(at, true);
    at += 4;
    const b = new Float32Array(nOut);
    for (let i = 0; i < nOut; i++, at += 4) b[i] = view.getFloat32(at, true);
    const w = Float32Array.from(new Int8Array(buf, at, nIn * nOut), (q) => q * scale);
    at += nIn * nOut;
    return { nIn, nOut, w, b };
  });
}

/** Returns the activations of every layer. The last one holds probabilities. */
export function run(net: Layer[], input: Float32Array): Float32Array[] {
  let x = input;
  return net.map((l, n) => {
    const y = new Float32Array(l.nOut);
    for (let o = 0; o < l.nOut; o++) {
      let s = l.b[o];
      for (let i = 0; i < l.nIn; i++) s += l.w[o * l.nIn + i] * x[i];
      y[o] = n < net.length - 1 ? Math.max(0, s) : s;
    }
    if (n === net.length - 1) {
      const max = Math.max(...y);
      let sum = 0;
      for (let i = 0; i < y.length; i++) sum += y[i] = Math.exp(y[i] - max);
      for (let i = 0; i < y.length; i++) y[i] /= sum;
    }
    return (x = y);
  });
}

/** Scales a drawing to 20px and centres it by mass on 28x28, the way MNIST was prepared. */
export function toMnist(src: HTMLCanvasElement): Float32Array | null {
  const { width: W, height: H } = src;
  const a = src.getContext('2d')!.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1, mx = 0, my = 0, m = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = a[(y * W + x) * 4 + 3];
    if (v > 20) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      mx += x * v; my += y * v; m += v;
    }
  }
  if (!m) return null;
  const k = 20 / Math.max(x1 - x0 + 1, y1 - y0 + 1);
  const c = document.createElement('canvas');
  c.width = c.height = 28;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 14 - (mx / m) * k, 14 - (my / m) * k, W * k, H * k);
  const d = g.getImageData(0, 0, 28, 28).data;
  return Float32Array.from({ length: 784 }, (_, i) => d[i * 4 + 3] / 255);
}
