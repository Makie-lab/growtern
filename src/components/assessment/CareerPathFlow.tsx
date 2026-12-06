"use client";

import { memo, useMemo } from "react";
import ReactFlow, { Background, BackgroundVariant, Controls, Handle, Position, type Edge, type Node, type NodeProps } from "reactflow";
import "reactflow/dist/style.css";

export interface FlowPathway {
  id: string;
  name: string;
  color: string;
  /** e.g. "S 3.653 · RF 87.5%" when the user has results. */
  subtitle: string;
  highlight: boolean;
  competencies: { code: string; name: string; weight: number; required: number }[];
}

type Kind = "pathway" | "competency";

interface FlowData {
  kind: Kind;
  title: string;
  subtitle: string;
  color: string;
  highlight: boolean;
}

function FlowNodeComponent({ data }: NodeProps<FlowData>) {
  return (
    <div
      style={{
        background: data.highlight ? data.color : "var(--paper)",
        color: data.highlight ? "#ffffff" : "var(--foreground)",
        border: `1px solid ${data.highlight ? data.color : `${data.color}88`}`,
        boxShadow: data.highlight ? "3px 3px 0 var(--press)" : "none",
        borderRadius: 0,
        padding: data.kind === "competency" ? "8px 10px" : "12px 18px",
        width: data.kind === "competency" ? 140 : 210,
        textAlign: "center",
      }}
    >
      {data.kind !== "pathway" && <Handle type="target" position={Position.Top} style={{ background: data.color, width: 6, height: 6, borderRadius: 0, border: 0 }} />}
      <p style={{ margin: 0, fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.04em", fontSize: data.kind === "competency" ? 10 : 12, color: data.highlight ? "#ffffff" : data.color, lineHeight: 1.25 }}>{data.title}</p>
      <p style={{ margin: "4px 0 0", fontSize: 10, opacity: 0.7, lineHeight: 1.2 }}>{data.subtitle}</p>
      {data.kind === "pathway" && <Handle type="source" position={Position.Bottom} style={{ background: data.color, width: 6, height: 6, borderRadius: 0, border: 0 }} />}
    </div>
  );
}

const NODE_TYPES = { flow: memo(FlowNodeComponent) };

/** AHP hierarchy of each pathway: the pathway and its weighted competencies, with the recommended pathway highlighted. */
export default function CareerPathFlow({ pathways }: { pathways: FlowPathway[] }) {
  const { nodes, edges } = useMemo(() => {
    const nodes: Node<FlowData>[] = [];
    const edges: Edge[] = [];
    const GAP = 150;
    const COLUMN = GAP * 6 + 80;

    pathways.forEach((p, col) => {
      const x0 = col * COLUMN;
      const width = GAP * (p.competencies.length - 1) + 140;
      const pathwayId = `p-${p.id}`;
      nodes.push({
        id: pathwayId,
        type: "flow",
        position: { x: x0 + width / 2 - 105, y: 0 },
        data: { kind: "pathway", title: p.name, subtitle: p.subtitle, color: p.color, highlight: p.highlight },
      });
      p.competencies.forEach((c, i) => {
        const id = `c-${c.code}`;
        nodes.push({
          id,
          type: "flow",
          position: { x: x0 + i * GAP, y: 150 },
          data: { kind: "competency", title: `${c.code} ${c.name}`, subtitle: `weight ${(c.weight * 100).toFixed(1)}% · R ${c.required}`, color: p.color, highlight: false },
        });
        edges.push({
          id: `${pathwayId}-${id}`,
          source: pathwayId,
          target: id,
          label: `${(c.weight * 100).toFixed(0)}%`,
          labelStyle: { fontSize: 9 },
          style: { stroke: p.color, strokeWidth: 1 + c.weight * 8, opacity: p.highlight ? 0.8 : 0.5 },
          animated: p.highlight,
        });
      });
    });
    return { nodes, edges };
  }, [pathways]);

  return (
    <div className="ms-figure h-[300px] overflow-hidden" data-fig="FIG_AHP" data-caption="Pathway → weighted competencies">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        fitView
        fitViewOptions={{ padding: 0.12 }}
        nodesDraggable={false}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
        minZoom={0.15}
      >
        <Background variant={BackgroundVariant.Lines} gap={16} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
