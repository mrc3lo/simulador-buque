"use client";

import { useEffect, useRef, useState } from "react";
import type { ShipMetrics } from "@/lib/physics";

interface P5Matrix {
  mat4: ArrayLike<number>;
}

interface P5RendererGL {
  uMVMatrix?: P5Matrix;
  uPMatrix?: P5Matrix;
}

interface P5Canvas {
  WEBGL: string;
  HALF_PI: number;
  TRIANGLES: string;
  width: number;
  height: number;
  _renderer?: P5RendererGL;
  setup?: () => void;
  draw?: () => void;
  windowResized?: () => void;
  createCanvas: (width: number, height: number, renderer: string) => void;
  resizeCanvas: (width: number, height: number) => void;
  pixelDensity: (density: number) => void;
  background: (...values: number[]) => void;
  orbitControl: (...values: number[]) => void;
  ambientLight: (...values: number[]) => void;
  directionalLight: (...values: number[]) => void;
  push: () => void;
  pop: () => void;
  translate: (x: number, y: number, z?: number) => void;
  rotateX: (angle: number) => void;
  rotateY: (angle: number) => void;
  noStroke: () => void;
  stroke: (...values: number[]) => void;
  strokeWeight: (weight: number) => void;
  fill: (...values: number[]) => void;
  plane: (width: number, height: number) => void;
  box: (width: number, height?: number, depth?: number) => void;
  sphere: (radius: number) => void;
  line: (...values: number[]) => void;
  beginShape: (kind: string) => void;
  vertex: (x: number, y: number, z: number) => void;
  endShape: () => void;
}

type ReferencePointKey = "kg" | "kb" | "km";

const REFERENCE_POINT_META: ReadonlyArray<{
  key: ReferencePointKey;
  label: string;
  colorClass: string;
  color: [number, number, number];
}> = [
  { key: "kg", label: "KG", colorClass: "is-kg", color: [241, 86, 79] },
  { key: "kb", label: "KB", colorClass: "is-kb", color: [62, 157, 255] },
  { key: "km", label: "KM", colorClass: "is-km", color: [45, 211, 164] },
];

type P5Constructor = new (
  sketch: (p: P5Canvas) => void,
  node: HTMLElement,
) => { remove: () => void };

type LabelRefMap = Record<ReferencePointKey, HTMLDivElement | null>;

export function ShipCanvas({ metrics }: { metrics: ShipMetrics }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const metricsRef = useRef(metrics);
  const labelRefs = useRef<LabelRefMap>({ kg: null, kb: null, km: null });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  useEffect(() => {
    let instance: { remove: () => void } | undefined;
    let disposed = false;

    const start = async () => {
      try {
        const p5Module = await import("p5");
        if (disposed || !containerRef.current) return;

        const P5 = p5Module.default as unknown as P5Constructor;
        instance = new P5(
          (p) => makeSketch(p, containerRef, metricsRef, labelRefs),
          containerRef.current,
        );
      } catch {
        if (!disposed) setFailed(true);
      }
    };

    void start();

    return () => {
      disposed = true;
      instance?.remove();
    };
  }, []);

  const pointValues: Record<ReferencePointKey, number> = {
    kg: metrics.kgM,
    kb: metrics.kbM,
    km: metrics.kmM,
  };

  return (
    <div className="ship-viewport" aria-label="Visualización 3D del buque">
      <div ref={containerRef} className="ship-canvas" />
      <div className="ship-point-labels" aria-hidden="true">
        {REFERENCE_POINT_META.map(({ key, label, colorClass }) => (
          <div
            key={key}
            ref={(el) => {
              labelRefs.current[key] = el;
            }}
            className={`ship-point-label ${colorClass}`}
          >
            <span className="ship-point-dot" />
            <span className="ship-point-code">{label}</span>
            <strong className="ship-point-value">
              {pointValues[key].toFixed(2)} m
            </strong>
          </div>
        ))}
      </div>
      <div className="canvas-hint">Arrastra para rotar · rueda para acercar</div>
      {failed && (
        <div className="canvas-error">No se pudo cargar la visualización 3D.</div>
      )}
    </div>
  );
}

function makeSketch(
  p: P5Canvas,
  containerRef: React.RefObject<HTMLDivElement | null>,
  metricsRef: React.MutableRefObject<ShipMetrics>,
  labelRefs: React.MutableRefObject<LabelRefMap>,
) {
  const canvasSize = () => {
    const width = Math.max(320, Math.min(containerRef.current?.clientWidth ?? 760, 900));
    return { width, height: Math.max(390, Math.round(width * 0.62)) };
  };

  p.setup = () => {
    const size = canvasSize();
    p.createCanvas(size.width, size.height, p.WEBGL);
    p.pixelDensity(Math.min(window.devicePixelRatio, 2));
  };

  p.windowResized = () => {
    const size = canvasSize();
    p.resizeCanvas(size.width, size.height);
  };

  p.draw = () => {
    const metrics = metricsRef.current;
    p.background(7, 29, 46);
    p.orbitControl(1, 1, 0.12);
    p.ambientLight(125);
    p.directionalLight(255, 244, 214, -0.7, -1, -0.5);
    p.directionalLight(60, 180, 220, 0.8, 0.2, -1);

    const draftVisual = Math.min(118, (metrics.draftM / 5) * 118);
    const waterY = 58;

    p.push();
    p.translate(0, waterY, 0);
    p.rotateX(p.HALF_PI);
    p.noStroke();
    p.fill(17, 113, 157, 215);
    p.plane(1150, 1000);
    p.pop();

    p.push();
    p.translate(0, -25 + draftVisual, 0);
    // The canvas Y axis points down, so invert the physical heel angle here:
    // a port-side load must lower the port side of the hull in the view.
    p.rotateX(-metrics.heelRadians);
    drawHull(p);

    p.push();
    p.translate(0, -44, 0);
    p.noStroke();
    p.fill(183, 194, 199);
    p.box(310, 9, 94);
    p.pop();

    p.push();
    p.translate(92, -78, 0);
    p.fill(231, 235, 234);
    p.box(78, 58, 62);
    p.translate(18, -40, 0);
    p.fill(173, 198, 207);
    p.box(42, 22, 62);
    p.pop();

    for (const load of metrics.positionedLoads) {
      p.push();
      p.translate(
        load.longitudinal * 10,
        -72 - load.stackLevel * 31,
        load.transverseM * 12,
      );
      p.noStroke();
      if (load.side === "port") p.fill(225, 70, 62);
      else p.fill(21, 184, 166);
      p.box(62, 29, 28);
      p.pop();
    }

    drawReferencePoints(p, metrics, labelRefs.current);
    p.pop();
  };
}

function drawHull(p: P5Canvas) {
  const bow = 185;
  const stern = -185;
  const beam = 49;
  const bottom = 40;
  const deck = -40;
  p.push();
  p.fill(39, 74, 91);
  p.stroke(112, 166, 186);
  p.strokeWeight(1.2);
  p.beginShape(p.TRIANGLES);
  const triangles = [
    [bow, deck, -beam, bow + 38, deck, 0, bow, deck, beam],
    [stern, deck, -beam, bow, deck, -beam, bow, bottom, 0],
    [stern, deck, -beam, bow, bottom, 0, stern, bottom, 0],
    [stern, deck, beam, bow, bottom, 0, bow, deck, beam],
    [stern, deck, beam, stern, bottom, 0, bow, bottom, 0],
    [stern, bottom, 0, bow, bottom, 0, stern, bottom, -beam],
    [stern, bottom, 0, bow, bottom, 0, stern, bottom, beam],
  ];
  for (const triangle of triangles) {
    for (let i = 0; i < triangle.length; i += 3) {
      p.vertex(triangle[i], triangle[i + 1], triangle[i + 2]);
    }
  }
  p.endShape();
  p.pop();
}

function projectWorldOrigin(p: P5Canvas): {
  leftPct: number;
  topPct: number;
  visible: boolean;
} {
  const mv = p._renderer?.uMVMatrix?.mat4;
  const pm = p._renderer?.uPMatrix?.mat4;
  if (!mv || !pm) {
    return { leftPct: 0, topPct: 0, visible: false };
  }

  // Transform local (0, 0, 0, 1) through model-view then projection matrices.
  const ex = mv[12];
  const ey = mv[13];
  const ez = mv[14];
  const ew = mv[15];

  const cx = pm[0] * ex + pm[4] * ey + pm[8] * ez + pm[12] * ew;
  const cy = pm[1] * ex + pm[5] * ey + pm[9] * ez + pm[13] * ew;
  const cz = pm[2] * ex + pm[6] * ey + pm[10] * ez + pm[14] * ew;
  const cw = pm[3] * ex + pm[7] * ey + pm[11] * ez + pm[15] * ew;

  if (cw <= 0) {
    return { leftPct: 0, topPct: 0, visible: false };
  }

  const ndcX = cx / cw;
  const ndcY = cy / cw;
  const ndcZ = cz / cw;
  const visible =
    ndcZ >= -1 &&
    ndcZ <= 1 &&
    ndcX >= -1.15 &&
    ndcX <= 1.15 &&
    ndcY >= -1.15 &&
    ndcY <= 1.15;

  return {
    leftPct: (ndcX * 0.5 + 0.5) * 100,
    topPct: (0.5 - ndcY * 0.5) * 100,
    visible,
  };
}

function drawReferencePoints(
  p: P5Canvas,
  metrics: ShipMetrics,
  labelElements: LabelRefMap,
) {
  const keel = 35;
  const scale = 14;
  const front = 74;
  const coords: Record<ReferencePointKey, { x: number; y: number }> = {
    kg: { x: metrics.transverseGM * 11, y: keel - metrics.kgM * scale },
    kb: { x: 0, y: keel - metrics.kbM * scale },
    km: { x: 0, y: keel - metrics.kmM * scale },
  };

  const projected: Array<{
    key: ReferencePointKey;
    leftPct: number;
    topPct: number;
    visible: boolean;
  }> = [];

  for (const meta of REFERENCE_POINT_META) {
    const { x, y } = coords[meta.key];
    p.push();
    p.translate(x, y, front);
    p.noStroke();
    p.fill(...meta.color);
    p.sphere(7);
    projected.push({ key: meta.key, ...projectWorldOrigin(p) });
    p.pop();
  }

  // Nudge vertically if two visible labels land on nearly the same screen row.
  const visibleItems = projected
    .filter((item) => item.visible)
    .sort((a, b) => a.topPct - b.topPct);
  const minGapPct = 5.2;
  for (let i = 1; i < visibleItems.length; i += 1) {
    const prev = visibleItems[i - 1];
    const curr = visibleItems[i];
    if (curr.topPct - prev.topPct < minGapPct) {
      curr.topPct = prev.topPct + minGapPct;
    }
  }

  for (const item of projected) {
    const el = labelElements[item.key];
    if (!el) continue;
    if (!item.visible) {
      el.style.opacity = "0";
      continue;
    }
    el.style.left = `${item.leftPct.toFixed(2)}%`;
    el.style.top = `${item.topPct.toFixed(2)}%`;
    el.style.opacity = "1";
  }
}
