import {
  createProgram,
  createImageTexture,
  createPlaceholderTexture,
  loadImage,
} from './glUtils';

const VERT_SRC = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTextureA;
uniform sampler2D uTextureB;
uniform vec2 uRes;
uniform vec2 uTexResA;
uniform vec2 uTexResB;
uniform float uProgress;
uniform float uBlur;
uniform float uLensDistortion;
uniform float uDotCount;
uniform vec3 uAccentColor;

vec2 coverUv(vec2 uv, vec2 imgRes, vec2 viewRes) {
  float viewAspect = viewRes.x / max(viewRes.y, 1.0);
  float imgAspect = imgRes.x / max(imgRes.y, 1.0);
  vec2 scale = (viewAspect > imgAspect)
    ? vec2(1.0, imgAspect / viewAspect)
    : vec2(viewAspect / imgAspect, 1.0);
  return (uv - 0.5) * scale + 0.5;
}

float sdHardwareAperture(vec2 p, float r) {
  vec2 a = abs(p);
  float diamond = (a.x + a.y) * 0.7071;
  float crossCore = min(max(a.x, a.y * 0.35), max(a.y, a.x * 0.35));
  return mix(diamond, crossCore, 0.35) - r;
}

vec4 sampleBlended(vec2 uv, float edgeBlur) {
  vec2 uvA = coverUv(uv, uTexResA, uRes);
  vec2 uvB = coverUv(uv, uTexResB, uRes);

  vec4 colA = texture(uTextureA, clamp(uvA, 0.001, 0.999));
  vec4 colB = texture(uTextureB, clamp(uvB, 0.001, 0.999));

  if (edgeBlur > 0.0005) {
    vec2 stepUv = vec2(edgeBlur, edgeBlur * 0.5);
    colA = (colA
      + texture(uTextureA, clamp(uvA + stepUv, 0.001, 0.999))
      + texture(uTextureA, clamp(uvA - stepUv, 0.001, 0.999))
      + texture(uTextureA, clamp(uvA + vec2(stepUv.x, -stepUv.y), 0.001, 0.999))
      + texture(uTextureA, clamp(uvA + vec2(-stepUv.x, stepUv.y), 0.001, 0.999))) * 0.2;
    colB = (colB
      + texture(uTextureB, clamp(uvB + stepUv, 0.001, 0.999))
      + texture(uTextureB, clamp(uvB - stepUv, 0.001, 0.999))
      + texture(uTextureB, clamp(uvB + vec2(stepUv.x, -stepUv.y), 0.001, 0.999))
      + texture(uTextureB, clamp(uvB + vec2(-stepUv.x, stepUv.y), 0.001, 0.999))) * 0.2;
  }

  // 4-point hardware aperture halftone wavefront sweeping diagonally
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 grid = vec2(uDotCount * aspect, uDotCount);
  vec2 cellUv = fract(uv * grid) - 0.5;
  vec2 cellId = (floor(uv * grid) + 0.5) / grid;

  float sweep = (cellId.x * 0.72 + (1.0 - cellId.y) * 0.28);
  float localT = clamp((uProgress * 1.45 - sweep * 0.45), 0.0, 1.0);
  float radius = localT * 0.74;
  float mask = 1.0 - smoothstep(-0.04, 0.04, sdHardwareAperture(cellUv, radius));

  vec4 mixed = mix(colA, colB, mask);

  // Subtle pillar-tinted specular lens glint along active wavefront
  float waveBand = exp(-pow((localT - 0.5) * 6.0, 2.0)) * sin(uProgress * 3.14159265);
  mixed.rgb += uAccentColor * waveBand * 0.22;
  return mixed;
}

void main() {
  float wipeAmt = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
  vec2 centered = vUv - 0.5;
  float r2 = dot(centered, centered);

  // 1:1 tack-sharp at rest; convex optical barrel warp during wipe
  float distort = uLensDistortion * wipeAmt * 0.24;
  vec2 warpedUv = 0.5 + centered * (1.0 + distort * r2);

  float edgeBlur = uBlur * wipeAmt * 0.012;
  fragColor = sampleBlended(warpedUv, edgeBlur);
}`;

export interface LiquidLensController {
  loadInitial: (url: string, accentRgb: [number, number, number]) => Promise<void>;
  transitionTo: (url: string, accentRgb: [number, number, number]) => Promise<void>;
  resize: () => void;
  destroy: () => void;
}

interface TextureEntry {
  texture: WebGLTexture | null;
  image: HTMLImageElement;
  width: number;
  height: number;
}

function easeExpoOut(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

export function createLiquidLensViewer(canvas: HTMLCanvasElement): LiquidLensController {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
  } catch {
    gl = null;
  }

  let ctx2d: CanvasRenderingContext2D | null = !gl ? canvas.getContext('2d') : null;
  const cache = new Map<string, TextureEntry>();
  let opToken = 0;
  let rafId: number | null = null;
  let destroyed = false;

  let currentEntry: TextureEntry | null = null;
  let nextEntry: TextureEntry | null = null;
  let accent: [number, number, number] = [0.0, 0.847, 0.941];
  let progress = 0;

  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let vbo: WebGLBuffer | null = null;
  let placeholderTex: WebGLTexture | null = null;

  let uTextureA: WebGLUniformLocation | null = null;
  let uTextureB: WebGLUniformLocation | null = null;
  let uRes: WebGLUniformLocation | null = null;
  let uTexResA: WebGLUniformLocation | null = null;
  let uTexResB: WebGLUniformLocation | null = null;
  let uProgress: WebGLUniformLocation | null = null;
  let uBlur: WebGLUniformLocation | null = null;
  let uLensDistortion: WebGLUniformLocation | null = null;
  let uDotCount: WebGLUniformLocation | null = null;
  let uAccentColor: WebGLUniformLocation | null = null;

  if (gl) {
    try {
      program = createProgram(gl, VERT_SRC, FRAG_SRC);
      vao = gl.createVertexArray();
      vbo = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const loc = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      placeholderTex = createPlaceholderTexture(gl);
      uTextureA = gl.getUniformLocation(program, 'uTextureA');
      uTextureB = gl.getUniformLocation(program, 'uTextureB');
      uRes = gl.getUniformLocation(program, 'uRes');
      uTexResA = gl.getUniformLocation(program, 'uTexResA');
      uTexResB = gl.getUniformLocation(program, 'uTexResB');
      uProgress = gl.getUniformLocation(program, 'uProgress');
      uBlur = gl.getUniformLocation(program, 'uBlur');
      uLensDistortion = gl.getUniformLocation(program, 'uLensDistortion');
      uDotCount = gl.getUniformLocation(program, 'uDotCount');
      uAccentColor = gl.getUniformLocation(program, 'uAccentColor');
    } catch (err) {
      console.warn('[LiquidLens] WebGL2 shader fallback to 2D:', err);
      gl = null;
      program = null;
      ctx2d = canvas.getContext('2d');
    }
  }

  function resize() {
    if (destroyed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (gl) {
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    renderFrame();
  }

  function drawCover2d(ctx: CanvasRenderingContext2D, img: HTMLImageElement, alpha: number) {
    const cw = canvas.width;
    const ch = canvas.height;
    const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  function renderFrame() {
    if (destroyed) return;

    if (gl && program && vao) {
      gl.useProgram(program);
      gl.bindVertexArray(vao);

      const texA = currentEntry?.texture ?? placeholderTex;
      const texB = nextEntry?.texture ?? texA;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.uniform1i(uTextureA, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texB);
      gl.uniform1i(uTextureB, 1);

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uTexResA, currentEntry?.width ?? 16, currentEntry?.height ?? 9);
      gl.uniform2f(
        uTexResB,
        nextEntry?.width ?? currentEntry?.width ?? 16,
        nextEntry?.height ?? currentEntry?.height ?? 9
      );
      gl.uniform1f(uProgress, progress);
      gl.uniform1f(uBlur, 1.0);
      gl.uniform1f(uLensDistortion, 1.0);
      gl.uniform1f(uDotCount, 28.0);
      gl.uniform3f(uAccentColor, accent[0], accent[1], accent[2]);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);
      return;
    }

    if (ctx2d) {
      ctx2d.fillStyle = '#0E1F18';
      ctx2d.fillRect(0, 0, canvas.width, canvas.height);
      if (currentEntry) {
        drawCover2d(ctx2d, currentEntry.image, 1);
      }
      if (nextEntry && progress > 0) {
        drawCover2d(ctx2d, nextEntry.image, progress);
      }
    }
  }

  async function ensureEntry(url: string): Promise<TextureEntry> {
    const existing = cache.get(url);
    if (existing) return existing;
    const image = await loadImage(url);
    const texture = gl ? createImageTexture(gl, image) : null;
    const entry: TextureEntry = {
      texture,
      image,
      width: image.naturalWidth || 1280,
      height: image.naturalHeight || 720,
    };
    cache.set(url, entry);
    return entry;
  }

  function cancelAnim() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  async function loadInitial(url: string, accentRgb: [number, number, number]) {
    const token = ++opToken;
    accent = accentRgb;
    try {
      const entry = await ensureEntry(url);
      if (destroyed || token !== opToken) return;
      currentEntry = entry;
      nextEntry = entry;
      progress = 0;
      resize();
    } catch {
      renderFrame();
    }
  }

  async function transitionTo(url: string, accentRgb: [number, number, number]) {
    const token = ++opToken;
    accent = accentRgb;
    cancelAnim();

    try {
      const target = await ensureEntry(url);
      if (destroyed || token !== opToken) return;

      if (!currentEntry || currentEntry === target) {
        currentEntry = target;
        nextEntry = target;
        progress = 0;
        renderFrame();
        return;
      }

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (reducedMotion) {
        currentEntry = target;
        nextEntry = target;
        progress = 0;
        renderFrame();
        return;
      }

      nextEntry = target;
      const startTime = performance.now();
      const durationMs = 420;

      const step = (now: number) => {
        if (destroyed || token !== opToken) return;
        const rawT = Math.min(1, (now - startTime) / durationMs);
        progress = easeExpoOut(rawT);
        renderFrame();
        if (rawT < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          currentEntry = target;
          nextEntry = target;
          progress = 0;
          rafId = null;
          renderFrame();
        }
      };

      rafId = requestAnimationFrame(step);
    } catch {
      renderFrame();
    }
  }

  function destroy() {
    destroyed = true;
    cancelAnim();
    if (gl) {
      for (const entry of cache.values()) {
        if (entry.texture) gl.deleteTexture(entry.texture);
      }
      if (placeholderTex) gl.deleteTexture(placeholderTex);
      if (vbo) gl.deleteBuffer(vbo);
      if (vao) gl.deleteVertexArray(vao);
      if (program) gl.deleteProgram(program);
    }
    cache.clear();
  }

  return {
    loadInitial,
    transitionTo,
    resize,
    destroy,
  };
}
