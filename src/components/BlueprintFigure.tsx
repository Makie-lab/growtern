/**
 * Exploded isometric drawing of the AHP hierarchy (pathway → competencies → careers),
 * drawn in the style of a technical manual figure. Purely decorative.
 */

type Pt = [number, number];

const CX = 270;
const A = 150; // half width of a plate
const B = 75; // half height of a plate (2:1 isometric)
const T = 9; // plate thickness

function plate(cy: number) {
  const top: Pt = [CX, cy - B];
  const right: Pt = [CX + A, cy];
  const bottom: Pt = [CX, cy + B];
  const left: Pt = [CX - A, cy];
  return { top, right, bottom, left };
}

/** Point on a plate's top face: u runs top→right, v runs top→left (both 0..1). */
function at(cy: number, u: number, v: number): Pt {
  const { top, right, left } = plate(cy);
  return [top[0] + u * (right[0] - top[0]) + v * (left[0] - top[0]), top[1] + u * (right[1] - top[1]) + v * (left[1] - top[1])];
}

const pts = (list: Pt[]) => list.map((p) => p.join(",")).join(" ");

function Plate({ cy, faceStyle }: { cy: number; faceStyle?: React.CSSProperties }) {
  const { top, right, bottom, left } = plate(cy);
  const sideL: Pt[] = [left, bottom, [bottom[0], bottom[1] + T], [left[0], left[1] + T]];
  const sideR: Pt[] = [bottom, right, [right[0], right[1] + T], [bottom[0], bottom[1] + T]];
  return (
    <g>
      <polygon points={pts(sideL)} style={{ fill: "var(--accent-wash)" }} />
      <polygon points={pts(sideR)} style={{ fill: "var(--paper)" }} />
      <polygon points={pts([top, right, bottom, left])} style={{ fill: "var(--paper)", ...faceStyle }} />
    </g>
  );
}

function Cell({ cy, u0, v0, du, dv, style }: { cy: number; u0: number; v0: number; du: number; dv: number; style: React.CSSProperties }) {
  return <polygon points={pts([at(cy, u0, v0), at(cy, u0 + du, v0), at(cy, u0 + du, v0 + dv), at(cy, u0, v0 + dv)])} style={style} />;
}

function Label({ x, y, to, text, anchor = "start" }: { x: number; y: number; to: Pt; text: string; anchor?: "start" | "end" }) {
  // Departure Mono advances ~0.62em per glyph at 11px (+ letter spacing).
  const width = text.length * 7.3;
  const leftEdge = anchor === "start" ? x : x - width;
  const rightEdge = leftEdge + width;
  const fromX = to[0] >= rightEdge ? rightEdge + 6 : to[0] <= leftEdge ? leftEdge - 6 : (leftEdge + rightEdge) / 2;
  const fromY = to[0] > leftEdge && to[0] < rightEdge ? (to[1] > y ? y + 5 : y - 14) : y - 4;
  return (
    <g>
      <line x1={fromX} y1={fromY} x2={to[0]} y2={to[1]} markerEnd="url(#bp-arrow)" />
      <text x={x} y={y} textAnchor={anchor} style={{ fill: "var(--accent)", stroke: "none" }}>
        {text}
      </text>
    </g>
  );
}

export default function BlueprintFigure({ className = "" }: { className?: string }) {
  const Y = [105, 235, 365]; // careers, competencies, pathway
  const weights = [0.32, 0.24, 0.2, 0.14, 0.1];

  return (
    <svg viewBox="0 0 540 470" className={className} role="img" aria-label="Exploded diagram of the AHP hierarchy: pathway, weighted competencies and careers">
      <defs>
        <marker id="bp-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L8,4 L0,8 z" style={{ fill: "var(--accent)" }} />
        </marker>
      </defs>

      <g style={{ stroke: "var(--accent)", strokeWidth: 1, strokeLinejoin: "round", fill: "none", fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.04em" }}>
        {/* Exploded-view guide lines */}
        <g strokeDasharray="6 6" opacity="0.7">
          <line x1={CX - A} y1={Y[0] + T} x2={CX - A} y2={Y[2]} />
          <line x1={CX + A} y1={Y[0] + T} x2={CX + A} y2={Y[2]} />
          <line x1={CX} y1={Y[0] + B + T} x2={CX} y2={Y[1] - B} />
          <line x1={CX} y1={Y[1] + B + T} x2={CX} y2={Y[2] - B} />
        </g>

        {/* Pathway plate: the solid base, with a hub like a disk */}
        <Plate cy={Y[2]} faceStyle={{ fill: "var(--accent-soft)" }} />
        <g opacity="0.55" strokeDasharray="10 8" style={{ stroke: "var(--paper)" }}>
          <line x1={CX - 90} y1={Y[2] - 10} x2={CX - 30} y2={Y[2] - 40} />
          <line x1={CX + 40} y1={Y[2] + 35} x2={CX + 100} y2={Y[2] + 5} />
          <line x1={CX - 60} y1={Y[2] + 30} x2={CX} y2={Y[2]} />
        </g>
        <ellipse cx={CX} cy={Y[2]} rx={34} ry={17} style={{ fill: "var(--paper)" }} />
        <ellipse cx={CX} cy={Y[2]} rx={18} ry={9} />

        {/* Competency plate: five weighted strips */}
        <Plate cy={Y[1]} />
        {(() => {
          let u = 0;
          return weights.map((w, i) => {
            const cell = (
              <Cell
                key={i}
                cy={Y[1]}
                u0={u + 0.015}
                v0={0.06}
                du={w - 0.03}
                dv={0.88}
                style={{ fill: "var(--accent)", fillOpacity: 0.15 + w * 2, stroke: "var(--accent)" }}
              />
            );
            u += w;
            return cell;
          });
        })()}

        {/* Career plate: a 4 × 3 grid of careers, best fit highlighted */}
        <Plate cy={Y[0]} />
        {Array.from({ length: 12 }, (_, k) => {
          const i = k % 4;
          const j = Math.floor(k / 4);
          const best = i === 2 && j === 1;
          const shaded = (i + j) % 2 === 0;
          return (
            <Cell
              key={k}
              cy={Y[0]}
              u0={0.06 + i * 0.225}
              v0={0.08 + j * 0.29}
              du={0.19}
              dv={0.24}
              style={{
                fill: best ? "var(--accent)" : shaded ? "var(--accent-soft)" : "var(--paper)",
                fillOpacity: best ? 1 : shaded ? 0.55 : 1,
              }}
            />
          );
        })}

        {/* Annotations */}
        <Label x={470} y={42} to={at(Y[0], 0.7, 0.35)} text="BEST FIT" anchor="end" />
        <Label x={24} y={Y[0] - 32} to={at(Y[0], 0.12, 0.85)} text="CAREERS ×12" />
        <Label x={24} y={Y[1] - 46} to={at(Y[1], 0.05, 0.9)} text="COMPETENCIES ×5" />
        <Label x={520} y={Y[1] + 10} to={[CX + A + 4, Y[1] + 2]} text="AHP WEIGHTS" anchor="end" />
        <Label x={24} y={Y[2] + 72} to={at(Y[2], 0.3, 0.95)} text="PATHWAY" />
        <Label x={520} y={Y[2] + 70} to={[CX + 20, Y[2] + 12]} text="50 ITEMS" anchor="end" />
      </g>
    </svg>
  );
}
