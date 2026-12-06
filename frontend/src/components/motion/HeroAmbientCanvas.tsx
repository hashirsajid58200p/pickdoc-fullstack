import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

/**
 * Hardware-accelerated WebGL GLSL flowing Silk drapery shader inspired by
 * React Bits (Silk). Tuned strictly to Pickdoc's Deep Clinical Navy (#07152E / #0B1F44)
 * and Cobalt Accent (#2563EB / #60A5FA) with smooth mouse parallax and subtle film grain.
 */
const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_mouse;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec2 rotate2d(vec2 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  }

  void main() {
    vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
    vec2 uv = (v_uv - 0.5) * aspect;

    // Gentle organic mouse parallax tilt
    vec2 mouseOffset = (u_mouse - 0.5) * 0.22;
    uv = rotate2d(uv + mouseOffset * 0.35, -0.32);

    float t = u_time * 0.42;
    vec2 p = uv * 2.35;

    // Layered silk cloth domain warping (React Bits Silk math)
    p.y += 0.045 * sin(7.5 * p.x - t * 1.1);

    float pattern = 0.6 + 0.4 * sin(
      4.4 * (
        p.x + p.y +
        cos(2.8 * p.x + 4.2 * p.y + t * 0.55) +
        0.04 * t
      ) +
      sin(14.0 * (p.x + p.y - 0.14 * t)) * 0.42
    );

    // Secondary soft cross-weave harmonic for rich liquid silk folds
    float fold2 = 0.5 + 0.5 * sin(
      3.1 * p.x - 2.6 * p.y +
      1.7 * cos(2.2 * p.y - 1.9 * p.x + t * 0.48)
    );

    float silk = clamp(mix(pattern, fold2, 0.36), 0.0, 1.0);

    // Specular ridge sheen along silk crests
    float crest = smoothstep(0.62, 0.99, silk);
    float deepFold = smoothstep(0.0, 0.48, silk);

    // Pickdoc Brand Palette: Deep Midnight Navy -> Clinical Navy -> Cobalt -> Luminous Sky Crest
    vec3 colAbyss   = vec3(0.024, 0.067, 0.165); // #06112A
    vec3 colNavy    = vec3(0.043, 0.122, 0.267); // #0B1F44
    vec3 colCobalt  = vec3(0.145, 0.388, 0.922); // #2563EB
    vec3 colSky     = vec3(0.420, 0.690, 0.992); // #6BB0FD

    vec3 color = mix(colAbyss, colNavy, deepFold);
    color = mix(color, colCobalt, smoothstep(0.32, 0.88, silk) * 0.78);
    color += colSky * crest * 0.34;

    // Gentle radial vignette so edges feel grounded and cinematic
    float vig = 1.0 - smoothstep(0.38, 1.25, length((v_uv - 0.5) * vec2(1.15, 1.0)));
    color *= (0.76 + 0.28 * vig);

    // Ultra-fine organic film grain (eliminates 8-bit gradient banding)
    float grain = (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.028;
    color += grain;

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Living WebGL GLSL Silk Hero Canvas (inspired by React Bits Silk).
 * Renders rich, fluid, deep clinical navy & cobalt silk folds at 60fps.
 */
export function HeroAmbientCanvas({
  pointer,
  className,
}: {
  pointer: { x: number; y: number; active: boolean };
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetMouseRef = useRef({ x: 0.5, y: 0.5 });
  const smoothMouseRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (pointer.active && rect.width > 0 && rect.height > 0) {
      targetMouseRef.current = {
        x: Math.max(0, Math.min(1, pointer.x / rect.width)),
        y: Math.max(0, Math.min(1, 1 - pointer.y / rect.height)),
      };
    } else {
      targetMouseRef.current = { x: 0.5, y: 0.5 };
    }
  }, [pointer]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;

    const vShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vShader || !fShader) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vShader);
    gl.attachShader(program, fShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const resLoc = gl.getUniformLocation(program, 'u_resolution');
    const mouseLoc = gl.getUniformLocation(program, 'u_mouse');

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const elapsed = prefersReducedMotion ? 4.2 : (now - start) / 1000;

      // Smooth spring lerp for pointer parallax
      const s = smoothMouseRef.current;
      const tgt = targetMouseRef.current;
      s.x += (tgt.x - s.x) * 0.05;
      s.y += (tgt.y - s.y) * 0.05;

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform1f(timeLoc, elapsed);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(mouseLoc, s.x, s.y);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      gl.deleteProgram(program);
      gl.deleteShader(vShader);
      gl.deleteShader(fShader);
      gl.deleteBuffer(buffer);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 overflow-hidden select-none bg-[#07152E]',
        className,
      )}
    >
      {/* Fallback silk gradient visible before first WebGL frame */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 50% 35%, #1E40AF 0%, #0B1F44 55%, #06112A 100%)',
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
      {/* Subtle bottom vignette into next light section */}
      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#06112A]/50 to-transparent" />
    </div>
  );
}

/**
 * Crisp luminous Magic UI (Border Beam) perimeter highlight around the Hero Search Bar.
 */
export function SearchBorderBeam({ className }: { className?: string }) {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute -inset-[1.5px] rounded-[17.5px] overflow-hidden opacity-90',
        className,
      )}
    >
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, transparent 280deg, rgba(147,197,253,0.45) 325deg, #FFFFFF 348deg, transparent 360deg)',
        }}
      />
    </div>
  );
}
