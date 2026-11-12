import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { desktop } from "../api";
import { backgroundColors } from "../backgrounds";
import { shaderSource, type ShaderSettings } from "../shaders";
import type { Config } from "../model";

export default function ShaderBackground({
  appearance,
  settings,
  preview = false,
  onError,
}: {
  appearance: Config["appearance"];
  settings: ShaderSettings;
  preview?: boolean;
  onError?: (error: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    errorRef = useRef(onError);
  errorRef.current = onError;
  const colors = backgroundColors(appearance);
  const [contextRevision, setContextRevision] = useState(0);
  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });
    let frame = 0,
      stopped = false,
      visible = true,
      elapsed = 0,
      last = 0,
      drawn = 0;
    let poll: ReturnType<typeof setInterval> | undefined;
    const objects: WebGLShader[] = [];
    let program: WebGLProgram | null = null,
      buffer: WebGLBuffer | null = null;
    const fail = (s: string) => {
      canvas.style.visibility = "hidden";
      errorRef.current?.(s);
    };
    if (!gl) {
      fail("WebGL indisponível. O fundo simples permanece ativo.");
      return;
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    try {
      const compile = (kind: number, source: string) => {
        const sh = gl.createShader(kind)!;
        objects.push(sh);
        gl.shaderSource(sh, source);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
          throw Error(gl.getShaderInfoLog(sh) || "Shader inválido");
        return sh;
      };
      program = gl.createProgram()!;
      gl.attachShader(
        program,
        compile(
          gl.VERTEX_SHADER,
          "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}",
        ),
      );
      gl.attachShader(
        program,
        compile(gl.FRAGMENT_SHADER, shaderSource(settings)),
      );
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program) || "Shader incompatível");
      gl.useProgram(program);
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const loc = gl.getAttribLocation(program, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const color = (n: string, c: string) =>
        gl.uniform3f(
          gl.getUniformLocation(program!, n),
          parseInt(c.slice(1, 3), 16) / 255,
          parseInt(c.slice(3, 5), 16) / 255,
          parseInt(c.slice(5, 7), 16) / 255,
        );
      color("u_primary", colors.primary);
      color("u_secondary", colors.secondary);
      color("u_highlight", colors.highlight);
      gl.uniform1f(
        gl.getUniformLocation(program, "u_scale"),
        settings.scale / 100,
      );
      canvas.style.visibility = "visible";
      errorRef.current?.("");
    } catch (e) {
      fail(String(e));
      objects.forEach((s) => gl.deleteShader(s));
      if (program) gl.deleteProgram(program);
      return;
    }
    const draw = (now: number) => {
      if (stopped) return;
      const moving = settings.speed > 0 && !reduced.matches;
      const active = visible && !document.hidden;
      if (
        active &&
        (!drawn ||
          (moving && now - drawn >= 1000 / (settings.quality === 2 ? 60 : 30)))
      ) {
        const rect = canvas.getBoundingClientRect(),
          max = preview ? 600 : [960, 1600, 2560][settings.quality] || 1600;
        const factor = Math.min(
          devicePixelRatio,
          max / Math.max(rect.width, rect.height),
        );
        const w = Math.max(1, Math.round(rect.width * factor)),
          h = Math.max(1, Math.round(rect.height * factor));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        if (moving && last)
          elapsed += (Math.min((now - last) / 1000, 0.1) * settings.speed) / 30;
        last = now;
        drawn = now;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(gl.getUniformLocation(program!, "u_resolution"), w, h);
        gl.uniform1f(gl.getUniformLocation(program!, "u_time"), elapsed);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (!active) last = 0;
      if (active && moving) frame = requestAnimationFrame(draw);
    };
    const wake = () => {
      cancelAnimationFrame(frame);
      drawn = 0;
      last = 0;
      frame = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(wake);
    resize.observe(canvas);
    document.addEventListener("visibilitychange", wake);
    reduced.addEventListener("change", wake);
    if (desktop && !preview)
      poll = setInterval(
        () =>
          void getCurrentWindow()
            .isVisible()
            .then((v) => {
              if (!stopped && visible !== v) {
                visible = v;
                wake();
              }
            })
            .catch(() => {}),
        1000,
      );
    const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frame);
      fail(
        "Renderização pausada. O fundo simples permanece enquanto o vídeo se recupera.",
      );
    };
    canvas.addEventListener("webglcontextlost", lost);
    const restored = () => setContextRevision((n) => n + 1);
    canvas.addEventListener("webglcontextrestored", restored);
    wake();
    return () => {
      stopped = true;
      clearInterval(poll);
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener("visibilitychange", wake);
      reduced.removeEventListener("change", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      objects.forEach((s) => gl.deleteShader(s));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [
    settings.preset,
    settings.code,
    settings.speed,
    settings.scale,
    settings.quality,
    colors.primary,
    colors.secondary,
    colors.highlight,
    preview,
    contextRevision,
  ]);
  return (
    <canvas
      ref={ref}
      className={preview ? "shader-preview" : "shader-background"}
      aria-hidden="true"
    />
  );
}
