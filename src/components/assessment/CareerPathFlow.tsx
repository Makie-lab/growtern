"use client";

import { memo, useMemo } from "react";
import ReactFlow, { Background, BackgroundVariant, Controls, Handle, Position, type Edge, type Node, type NodeProps } from "reactflow";
import "reactflow/dist/style.css";
import { pathwayByCode, type PathwayCode } from "@/data/assessment/pathways";

type Kind = "pathway" | "competency";

interface FlowData {
  kind: Kind;
  title: string;
  subtitle: string;
  color: string;
  highlight: boolean;
}

export interface FlowPathway {
  code: PathwayCode;
  subtitle: string;
  highlight: boolean;
  competencies: { code: string; name: string; weight: number; subtitle: string; highlight?: boolean }[];
}

function FlowNodeComponent({ data }: NodeProps<FlowData>) {
  return (
    <div
      style={{
        background: data.highlight ? `${data.color}33` : `${data.color}14`,
        border: `2px solid ${data.highlight ? data.color : `${data.color}66`}`,
        boxShadow: data.highlight ? `0 0 20px ${data.color}66` : "0 2px 12px rgba(0,0,0,0.08)",
        borderRadius: 14,
        padding: data.kind === "competency" ? "8px 12px" : "12px 18px",
        width: data.kind === "competency" ? 150 : 190,
        textAlign: "center",
      }}
    >
      {data.kind !== "pathway" && <Handle type="target" position={Position.Top} style={{ background: data.color, width: 6, height: 6 }} />}
      <p style={{ margin: 0, fontSize: data.kind === "competency" ? 11 : 13, fontWeight: 700, color: data.color, lineHeight: 1.25 }}>{data.title}</p>
      <p style={{ margin: "4px 0 0", fontSize: 10, opacity: 0.7, lineHeight: 1.2 }}>{data.subtitle}</p>
      {data.kind === "pathway" && <Handle type="source" position={Position.Bottom} style={{ background: data.color, width: 6, height: 6 }} />}
    </div>
  );
}

const NODE_TYPES = { flow: memo(FlowNodeComponent) };

/**
 * AHP hierarchy: each pathway → its competencies, edge thickness = AHP weight. Either pass the
 * respondent's results (ranking + scores) or a ready list of pathways (career-path page).
 */
export default function CareerPathFlow({
  ranking,
  scores,
  pathways,
}: {
  ranking?: { code: PathwayCode; pathway_id: number; match_score: number; readiness_rank: number }[];
  scores?: { pathway_id: number; code: string; name: string; ahp_weight: number; c_score: number; required_level: number }[];
  pathways?: FlowPathway[];
}) {
  const { nodes, edges } = useMemo(() => {
    const list: FlowPathway[] =
      pathways ??
      (ranking ?? []).map((r, i) => ({
        code: r.code,
        subtitle: `Rank ${Number(r.readiness_rank)} · match ${r.match_score.toFixed(2)}`,
        highlight: i === 0,
        competencies: (scores ?? [])
          .filter((s) => s.pathway_id === r.pathway_id)
          .map((s) => ({ code: s.code, name: s.name, weight: s.ahp_weight, subtitle: `w ${(s.ahp_weight * 100).toFixed(0)}% · you ${s.c_score.toFixed(1)}/${s.required_level}`, highlight: s.c_score >= s.required_level })),
      }));
    const nodes: Node<FlowData>[] = [];
    const edges: Edge[] = [];
    const GAP = 170;
    let x = 0;
    list.forEach((p) => {
      const color = pathwayByCode[p.code].color;
      const width = GAP * Math.max(1, p.competencies.length);
      const pid = `p-${p.code}`;
      nodes.push({ id: pid, type: "flow", position: { x: x + width / 2 - 95 - 10, y: 0 }, data: { kind: "pathway", title: pathwayByCode[p.code].name, subtitle: p.subtitle, color, highlight: p.highlight } });
      p.competencies.forEach((c, i) => {
        const id = `c-${c.code}`;
        nodes.push({ id, type: "flow", position: { x: x + i * GAP, y: 150 }, data: { kind: "competency", title: c.name, subtitle: c.subtitle, color, highlight: Boolean(c.highlight) && p.highlight } });
        edges.push({
          id: `${pid}-${id}`, source: pid, target: id, animated: p.highlight,
          label: `${(c.weight * 100).toFixed(0)}%`, labelStyle: { fontSize: 9 },
          style: { stroke: color, strokeWidth: 1 + c.weight * 8, opacity: p.highlight ? 0.85 : 0.45 },
        });
      });
      x += width + 80;
    });
    return { nodes, edges };
  }, [ranking, scores, pathways]);

  return (
    <div className="h-[360px] rounded-2xl overflow-hidden border border-[var(--hairline)]">
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={NODE_TYPES} fitView fitViewOptions={{ padding: 0.15 }}
        nodesDraggable={false} nodesConnectable={false} proOptions={{ hideAttribution: true }} minZoom={0.15}>
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
