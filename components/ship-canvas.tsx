"use client";

// Visor 3D del buque con p5.js (WebGL): renderiza el casco, contenedores, vista realista/clásica y etiquetas proyectadas KG/KB/KM.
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
  millis: () => number;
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
  const [realistic, setRealistic] = useState(true);
  const realisticRef = useRef(realistic);
  const [failed, setFailed] = useState(false);

  // Configura el ciclo de vida de la instancia p5.js dentro del contenedor DOM.
  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  // Configura el ciclo de vida de la instancia p5.js dentro del contenedor DOM.
  useEffect(() => {
    realisticRef.current = realistic;
  }, [realistic]);

  // Configura el ciclo de vida de la instancia p5.js dentro del contenedor DOM.
  useEffect(() => {
    let instance: { remove: () => void } | undefined;
    let disposed = false;

    const start = async () => {
      try {
        const p5Module = await import("p5");
        if (disposed || !containerRef.current) return;

        const P5 = p5Module.default as unknown as P5Constructor;
        instance = new P5(
          (p) => makeSketch(p, containerRef, metricsRef, labelRefs, realisticRef),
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
      <button
        type="button"
        className="canvas-mode-toggle"
        onClick={() => setRealistic((prev) => !prev)}
        title="Alternar entre vista realista y vista clásica"
      >
        {realistic ? "Vista clásica" : "Vista realista"}
      </button>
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
  realisticRef: React.MutableRefObject<boolean>,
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
    const isRealistic = realisticRef.current;

    if (isRealistic) {
      p.background(10, 35, 56);
      p.orbitControl(1, 1, 0.12);
      p.ambientLight(135);
      p.directionalLight(255, 246, 224, -0.65, -1, -0.45);
      p.directionalLight(75, 165, 215, 0.75, 0.35, -0.85);
    } else {
      p.background(7, 29, 46);
      p.orbitControl(1, 1, 0.12);
      p.ambientLight(125);
      p.directionalLight(255, 244, 214, -0.7, -1, -0.5);
      p.directionalLight(60, 180, 220, 0.8, 0.2, -1);
    }

    const draftVisual = Math.min(118, (metrics.draftM / 5) * 118);
    const waterY = 58;

    if (isRealistic) {
      drawRealisticOcean(p, waterY);
    } else {
      p.push();
      p.translate(0, waterY, 0);
      p.rotateX(p.HALF_PI);
      p.noStroke();
      p.fill(17, 113, 157, 215);
      p.plane(1150, 1000);
      p.pop();
    }

    p.push();
    p.translate(0, -25 + draftVisual, 0);
    // En el eje Y del lienzo hacia abajo, se invierte el ángulo de escora físico:
    // una carga a babor debe inclinar el costado de babor hacia abajo en la vista.
    p.rotateX(-metrics.heelRadians);

    if (isRealistic) {
      drawRealisticShip(p, metrics);
    } else {
      drawClassicShip(p, metrics);
    }

    drawReferencePoints(p, metrics, labelRefs.current, isRealistic);
    p.pop();
  };
}

function drawClassicShip(p: P5Canvas, metrics: ShipMetrics) {
  drawClassicHull(p);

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
}

function drawClassicHull(p: P5Canvas) {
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

  // Transforma el origen local (0, 0, 0, 1) por las matrices modelo-vista y proyección.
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

// Dibuja el océano animado con una malla de olas suaves sobre un plano marino profundo.
function drawRealisticOcean(p: P5Canvas, waterY: number) {
  // Deep seabed/ocean backdrop plane.
  p.push();
  p.translate(0, waterY + 5, 0);
  p.rotateX(p.HALF_PI);
  p.noStroke();
  p.fill(8, 52, 78);
  p.plane(1300, 1100);
  p.pop();

  // Gently animated semi-transparent wave surface.
  const time = p.millis() * 0.0014;
  const cols = 12;
  const rows = 10;
  const spanX = 960;
  const spanZ = 760;
  const stepX = spanX / cols;
  const stepZ = spanZ / rows;
  const startX = -spanX / 2;
  const startZ = -spanZ / 2;
  const waveY = (x: number, z: number) =>
    waterY +
    Math.sin(x * 0.017 + time) * 2.1 +
    Math.cos(z * 0.022 + time * 0.85) * 1.7;

  p.push();
  p.noStroke();
  p.fill(19, 116, 158, 195);
  p.beginShape(p.TRIANGLES);
  for (let ix = 0; ix < cols; ix += 1) {
    const x0 = startX + ix * stepX;
    const x1 = x0 + stepX;
    for (let iz = 0; iz < rows; iz += 1) {
      const z0 = startZ + iz * stepZ;
      const z1 = z0 + stepZ;
      const y00 = waveY(x0, z0);
      const y10 = waveY(x1, z0);
      const y01 = waveY(x0, z1);
      const y11 = waveY(x1, z1);
      p.vertex(x0, y00, z0);
      p.vertex(x1, y10, z0);
      p.vertex(x1, y11, z1);
      p.vertex(x0, y00, z0);
      p.vertex(x1, y11, z1);
      p.vertex(x0, y01, z1);
    }
  }
  p.endShape();
  p.pop();
}

// Dibuja el buque completo en modo realista (casco, cubierta, superestructura y contenedores).
function drawRealisticShip(p: P5Canvas, metrics: ShipMetrics) {
  drawRealisticHull(p);
  drawRealisticDeck(p);
  drawRealisticSuperstructure(p);
  for (const load of metrics.positionedLoads) {
    drawRealisticContainer(p, load);
  }
}

function drawQuadBand(
  p: P5Canvas,
  x0: number,
  x1: number,
  yTop: number,
  yBot: number,
  zTop0: number,
  zTop1: number,
  zBot0: number,
  zBot1: number,
) {
  for (const sign of [-1, 1]) {
    p.vertex(x0, yTop, sign * zTop0);
    p.vertex(x1, yTop, sign * zTop1);
    p.vertex(x1, yBot, sign * zBot1);
    p.vertex(x0, yTop, sign * zTop0);
    p.vertex(x1, yBot, sign * zBot1);
    p.vertex(x0, yBot, sign * zBot0);
  }
}

// Dibuja el casco detallado con obra muerta, franja de flotación, obra viva, timón, hélice y bulbo de proa.
function drawRealisticHull(p: P5Canvas) {
  const stern = -185;
  const bowShoulder = 135;
  const bowTip = 224;
  const deckY = -40;
  const stripeTopY = 2;
  const stripeBotY = 8;
  const bottomY = 40;
  const beam = 49;
  const keelHalf = 22;

  // Upper hull (navy slate) from deck to waterline stripe.
  p.push();
  p.noStroke();
  p.fill(30, 58, 76);
  p.beginShape(p.TRIANGLES);
  drawQuadBand(p, stern, bowShoulder, deckY, stripeTopY, beam, beam, beam * 0.94, beam * 0.94);
  drawQuadBand(p, bowShoulder, bowTip, deckY, stripeTopY, beam, 3, beam * 0.94, 2);
  p.endShape();
  p.pop();

  // White waterline boot-top stripe.
  p.push();
  p.noStroke();
  p.fill(232, 240, 244);
  p.beginShape(p.TRIANGLES);
  drawQuadBand(p, stern, bowShoulder, stripeTopY, stripeBotY, beam * 0.94, beam * 0.94, beam * 0.9, beam * 0.9);
  drawQuadBand(p, bowShoulder, bowTip, stripeTopY, stripeBotY, beam * 0.94, 2, beam * 0.9, 1.5);
  p.endShape();
  p.pop();

  // Lower antifouling hull (oxide red) from stripe to keel + flat bottom.
  p.push();
  p.noStroke();
  p.fill(152, 46, 44);
  p.beginShape(p.TRIANGLES);
  drawQuadBand(p, stern, bowShoulder, stripeBotY, bottomY, beam * 0.9, beam * 0.9, keelHalf, keelHalf);
  drawQuadBand(p, bowShoulder, bowTip - 8, stripeBotY, bottomY, beam * 0.9, 1.5, keelHalf, 1.5);
  // Flat keel bottom
  p.vertex(stern, bottomY, -keelHalf);
  p.vertex(bowShoulder, bottomY, -keelHalf);
  p.vertex(bowShoulder, bottomY, keelHalf);
  p.vertex(stern, bottomY, -keelHalf);
  p.vertex(bowShoulder, bottomY, keelHalf);
  p.vertex(stern, bottomY, keelHalf);
  p.vertex(bowShoulder, bottomY, -keelHalf);
  p.vertex(bowTip - 8, bottomY, 0);
  p.vertex(bowShoulder, bottomY, keelHalf);
  p.endShape();
  p.pop();

  // Stern transom closing the aft hull.
  p.push();
  p.translate(stern + 1, -19, 0);
  p.noStroke();
  p.fill(26, 50, 66);
  p.box(4, 42, beam * 1.88);
  p.translate(0, 41, 0);
  p.fill(142, 42, 40);
  p.box(4, 38, beam * 1.45);
  p.pop();

  // Rudder and brass propeller under the stern.
  p.push();
  p.translate(stern - 6, 23, 0);
  p.noStroke();
  p.fill(120, 38, 36);
  p.box(12, 22, 3);
  p.translate(-6, 0, 0);
  p.fill(204, 158, 68);
  p.sphere(4.5);
  p.box(3, 18, 4);
  p.box(3, 4, 18);
  p.pop();

  // Bulbous bow under the stem.
  p.push();
  p.translate(bowTip - 10, 24, 0);
  p.noStroke();
  p.fill(152, 46, 44);
  p.box(26, 15, 13);
  p.translate(12, 0, 0);
  p.sphere(7.5);
  p.pop();
}

// Dibuja la cubierta principal, castillo de proa, bordas y escotillas de carga.
function drawRealisticDeck(p: P5Canvas) {
  // Main steel deck surface.
  p.push();
  p.translate(-12, -42, 0);
  p.noStroke();
  p.fill(74, 90, 98);
  p.box(336, 5, 94);
  p.pop();

  // Bow forecastle deck.
  p.push();
  p.translate(168, -44, 0);
  p.noStroke();
  p.fill(88, 106, 114);
  p.box(42, 8, 56);
  p.pop();

  // Port and starboard deck bulwarks (gunwales).
  for (const sign of [-1, 1]) {
    p.push();
    p.translate(-14, -47, sign * 46);
    p.noStroke();
    p.fill(44, 74, 92);
    p.box(332, 6, 3);
    p.pop();
  }

  // Cargo bay hatch coamings.
  for (const x of [-100, 0, 100]) {
    for (const z of [-36, 36]) {
      p.push();
      p.translate(x, -51, z);
      p.noStroke();
      p.fill(122, 138, 146);
      p.box(68, 11, 32);
      p.pop();
    }
  }
}

// Dibuja la superestructura, puente de mando, chimenea, radar y botes salvavidas.
function drawRealisticSuperstructure(p: P5Canvas) {
  // Lower and mid accommodation block (narrowed to avoid clipping side containers).
  p.push();
  p.translate(92, -74, 0);
  p.noStroke();
  p.fill(236, 240, 242);
  p.box(70, 56, 42);

  // Mid-level dark window strip.
  p.translate(-2, -10, 0);
  p.fill(34, 62, 84);
  p.box(71, 6, 43);

  // Navigation bridge and overhanging bridge wings.
  p.translate(12, -26, 0);
  p.fill(242, 246, 247);
  p.box(38, 22, 42);
  p.translate(0, 2, 0);
  p.fill(222, 230, 234);
  p.box(22, 10, 82);

  // Bridge panoramic windows.
  p.translate(-3, -3, 0);
  p.fill(20, 48, 70);
  p.box(39, 7, 43);

  // Funnel (chimenea) aft of the bridge.
  p.translate(-24, -12, 0);
  p.fill(210, 68, 52);
  p.box(16, 22, 14);
  p.translate(0, -13, 0);
  p.fill(36, 42, 48);
  p.box(17, 5, 15);

  // Radar mast and scanner bar.
  p.translate(22, -10, 0);
  p.fill(204, 214, 220);
  p.box(3, 24, 3);
  p.translate(0, -9, 0);
  p.fill(240, 244, 246);
  p.box(4, 3, 22);
  p.pop();

  // Orange lifeboats on port and starboard davits.
  for (const sign of [-1, 1]) {
    p.push();
    p.translate(76, -66, sign * 24);
    p.noStroke();
    p.fill(232, 110, 42);
    p.box(22, 8, 7);
    p.pop();
  }
}

// Dibuja un contenedor individual con color según banda, marcos y nervaduras verticales.
function drawRealisticContainer(
  p: P5Canvas,
  load: ShipMetrics["positionedLoads"][number],
) {
  const x = load.longitudinal * 10;
  const y = -72 - load.stackLevel * 31;
  const z = load.transverseM * 12;
  const isPort = load.side === "port";

  p.push();
  p.translate(x, y, z);
  p.noStroke();
  p.fill(isPort ? 214 : 20, isPort ? 66 : 172, isPort ? 58 : 156);
  p.box(62, 28, 28);

  // Structural corner frame bands.
  p.fill(isPort ? 156 : 14, isPort ? 44 : 124, isPort ? 40 : 114);
  p.push();
  p.translate(0, -13.5, 0);
  p.box(63, 2.2, 29);
  p.translate(0, 27, 0);
  p.box(63, 2.2, 29);
  p.pop();

  // Vertical corrugation ribs along container sides.
  for (const rx of [-22, -11, 0, 11, 22]) {
    p.push();
    p.translate(rx, 0, 0);
    p.box(2.2, 25, 29.2);
    p.pop();
  }
  p.pop();
}

// Dibuja las esferas 3D de KG, KB y KM y actualiza la posición 2D de sus etiquetas HTML.
function drawReferencePoints(
  p: P5Canvas,
  metrics: ShipMetrics,
  labelElements: LabelRefMap,
  isRealistic: boolean,
) {
  const keel = 35;
  const scale = 14;
  const front = 74;
  const coords: Record<ReferencePointKey, { x: number; y: number }> = {
    kg: { x: metrics.transverseGM * 11, y: keel - metrics.kgM * scale },
    kb: { x: 0, y: keel - metrics.kbM * scale },
    km: { x: 0, y: keel - metrics.kmM * scale },
  };

  if (isRealistic) {
    const topY = Math.min(coords.kg.y, coords.kb.y, coords.km.y);
    p.push();
    p.stroke(215, 232, 238, 165);
    p.strokeWeight(1.5);
    p.line(0, keel, front, 0, topY, front);
    p.pop();
  }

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

  // Separa verticalmente las etiquetas visibles en el costado izquierdo si quedan demasiado cerca en pantalla.
  const minTopPct = 7;
  const maxTopPct = 85;
  const visibleItems = projected
    .filter((item) => item.visible)
    .map((item) => ({
      ...item,
      topPct: Math.max(minTopPct, Math.min(maxTopPct, item.topPct)),
    }))
    .sort((a, b) => a.topPct - b.topPct);
  const minGapPct = 6.8;
  for (let i = 1; i < visibleItems.length; i += 1) {
    const prev = visibleItems[i - 1];
    const curr = visibleItems[i];
    if (curr.topPct - prev.topPct < minGapPct) {
      curr.topPct = prev.topPct + minGapPct;
    }
  }
  if (visibleItems.length > 0 && visibleItems[visibleItems.length - 1].topPct > maxTopPct) {
    visibleItems[visibleItems.length - 1].topPct = maxTopPct;
    for (let i = visibleItems.length - 2; i >= 0; i -= 1) {
      const next = visibleItems[i + 1];
      const curr = visibleItems[i];
      if (next.topPct - curr.topPct < minGapPct) {
        curr.topPct = Math.max(minTopPct, next.topPct - minGapPct);
      }
    }
  }

  const visibleByKey = new Map(visibleItems.map((item) => [item.key, item]));
  for (const item of projected) {
    const el = labelElements[item.key];
    if (!el) continue;
    const adjusted = visibleByKey.get(item.key);
    if (!adjusted) {
      el.style.opacity = "0";
      continue;
    }
    el.style.top = `${adjusted.topPct.toFixed(2)}%`;
    el.style.opacity = "1";
  }
}
