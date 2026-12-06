/**
 * Exploded isometric drawing of the study's model (Chapter 3, Section 3.6):
 * coded job postings → AHP competency weights → readiness ranking of the four pathways.
 * Drawn in the style of a technical manual figure. Purely decorative.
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
  const Y = [105, 235, 365]; // readiness ranking, competencies, job postings
  const weights = [0.32, 0.24, 0.2, 0.14, 0.1];

  return (
    <svg viewBox="0 0 540 470" className={className} role="img" aria-label="Exploded diagram of the model: job postings give AHP competency weights, which rank the four pathways">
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

        {/* Job-postings plate: the solid base the weights are derived from */}
        <Plate cy={Y[2]} faceStyle={{ fill: "var(--accent-soft)" }} />
        <g opacity="0.55" strokeDasharray="10 8" style={{ stroke: "var(--paper)" }}>
          <line x1={CX - 90} y1={Y[2] - 10} x2={CX - 30} y2={Y[2] - 40} />
          <line x1={CX + 40} y1={Y[2] + 35} x2={CX + 100} y2={Y[2] + 5} />
          <line x1={CX - 60} y1={Y[2] + 30} x2={CX} y2={Y[2]} />
        </g>
        <ellipse cx={CX} cy={Y[2]} rx={34} ry={17} style={{ fill: "var(--paper)" }} />
        <ellipse cx={CX} cy={Y[2]} rx={18} ry={9} />

        {/* Competency plate: weighted strips (5 to 6 per pathway) */}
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

        {/* Ranking plate: the four pathways, the best match highlighted */}
        <Plate cy={Y[0]} />
        {Array.from({ length: 4 }, (_, k) => {
          const i = k % 2;
          const j = Math.floor(k / 2);
          const best = i === 1 && j === 0;
          return (
            <Cell
              key={k}
              cy={Y[0]}
              u0={0.07 + i * 0.46}
              v0={0.07 + j * 0.46}
              du={0.4}
              dv={0.4}
              style={{
                fill: best ? "var(--accent)" : k === 3 ? "var(--paper)" : "var(--accent-soft)",
                fillOpacity: best ? 1 : k === 0 ? 0.7 : 0.4,
              }}
            />
          );
        })}

        {/* Annotations */}
        <Label x={470} y={42} to={at(Y[0], 0.75, 0.25)} text="RANK 1" anchor="end" />
        <Label x={24} y={Y[0] - 32} to={at(Y[0], 0.12, 0.85)} text="4 PATHWAYS" />
        <Label x={24} y={Y[1] - 46} to={at(Y[1], 0.05, 0.9)} text="22 COMPETENCIES" />
        <Label x={520} y={Y[1] + 10} to={[CX + A + 4, Y[1] + 2]} text="AHP WEIGHTS" anchor="end" />
        <Label x={24} y={Y[2] + 72} to={at(Y[2], 0.3, 0.95)} text="JOB POSTINGS" />
        <Label x={520} y={Y[2] + 70} to={[CX + 20, Y[2] + 12]} text="F(i) · 2/1/0" anchor="end" />
      </g>
    </svg>
  );
}
