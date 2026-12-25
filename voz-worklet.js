// Baja en vivo lo que suena igual en los dos parlantes (casi siempre, la voz principal).
// No toca los graves (bajo y bombo) ni lo que está abierto a los costados.
const N = 4096, SALTO = N / 4;
const COS = new Float32Array(N / 2), SEN = new Float32Array(N / 2), VEN = new Float32Array(N), REV = new Uint16Array(N);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SEN[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) { VEN[i] = Math.sqrt(.5 - .5 * Math.cos(2 * Math.PI * i / N)); let r = 0; for (let b = 1, x = i; b < N; b <<= 1, x >>= 1) r = r << 1 | x & 1; REV[i] = r; }
function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let m = 2; m <= N; m <<= 1) { const h = m >> 1, p = N / m;
    for (let i = 0; i < N; i += m) for (let j = 0, k = 0; j < h; j++, k += p) {
      const a = i + j, b = a + h, x = re[b] * COS[k] + im[b] * SEN[k], y = im[b] * COS[k] - re[b] * SEN[k];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
class Filtro {
  constructor(hz) {
    this.nivel = .7; this.pos = 0; this.mono = 0;
    this.eL = new Float32Array(N); this.eR = new Float32Array(N); this.sL = new Float32Array(N); this.sR = new Float32Array(N);
    this.re = new Float32Array(N); this.im = new Float32Array(N); this.g = new Float32Array(N / 2).fill(1); this.banda = new Float32Array(N / 2);
    const rampa = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
    for (let k = 1; k < N / 2; k++) { const f = k * hz / N; this.banda[k] = rampa(f, 130, 220) * (1 - rampa(f, 9000, 13000)); }
  }
  // Procesa de a una muestra; escribe el resultado en oL/oR
  bloque(L, R, oL, oR) {
    for (let i = 0; i < L.length; i++) {
      const p = N - SALTO + this.pos;
      this.eL[p] = L[i]; this.eR[p] = R[i]; oL[i] = this.sL[this.pos]; oR[i] = this.sR[this.pos];
      if (++this.pos === SALTO) { this.pos = 0; this.cuadro(); }
    }
  }
  cuadro() {
    const { re, im, g, eL, eR, sL, sR } = this;
    sL.copyWithin(0, SALTO); sR.copyWithin(0, SALTO); sL.fill(0, N - SALTO); sR.fill(0, N - SALTO);
    for (let i = 0; i < N; i++) { re[i] = eL[i] * VEN[i]; im[i] = eR[i] * VEN[i]; }
    fft(re, im);
    let dif = 0, tot = 0;
    for (let k = 1; k < N / 2; k++) {
      const q = N - k, lr = (re[k] + re[q]) / 2, li = (im[k] - im[q]) / 2, rr = (im[k] + im[q]) / 2, ri = (re[q] - re[k]) / 2;
      const e = lr * lr + li * li + rr * rr + ri * ri, igual = e > 1e-12 ? Math.max(0, 2 * (lr * rr + li * ri) / e) : 0;
      dif += (lr - rr) ** 2 + (li - ri) ** 2; tot += e;
      const meta = 1 - this.nivel * this.banda[k] * igual;
      g[k] += (meta - g[k]) * .6;
      re[k] *= g[k]; im[k] *= g[k]; re[q] *= g[k]; im[q] *= g[k];
    }
    if (tot > 1e-3) this.mono += ((dif / tot < 1e-4 ? 1 : 0) - this.mono) * .02;
    // Transformada inversa: conjugar, transformar y conjugar
    for (let i = 0; i < N; i++) im[i] = -im[i];
    fft(re, im);
    for (let i = 0; i < N; i++) { const v = VEN[i] / (N * 2); sL[i] += re[i] * v; sR[i] -= im[i] * v; }
    eL.copyWithin(0, SALTO); eR.copyWithin(0, SALTO);
  }
}
if (typeof registerProcessor === 'function') registerProcessor('voz', class extends AudioWorkletProcessor {
  constructor() { super(); this.f = new Filtro(sampleRate); this.n = 0; this.pico = 0; this.port.onmessage = e => this.f.nivel = e.data; }
  process([ent], [sal]) {
    const L = ent[0]; if (!L) return true;
    this.f.bloque(L, ent[1] || L, sal[0], sal[1]);
    for (let i = 0; i < L.length; i++) this.pico = Math.max(this.pico, Math.abs(L[i]));
    if (++this.n % 200 === 0) { this.port.postMessage({ pico: this.pico, mono: this.f.mono > .8 }); this.pico = 0; }
    return true;
  }
}); else globalThis.Filtro = Filtro;
