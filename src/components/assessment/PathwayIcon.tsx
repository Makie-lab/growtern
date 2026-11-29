import { Code2, Database, Headset, Workflow, type LucideProps } from "lucide-react";
import type { PathwayIcon as PathwayIconName } from "@/data/study/pathways";

const icons = { Code2, Headset, Workflow, Database };

/** Icon of one of the study's four pathways (SD, TS, SA, DA). */
export default function PathwayIcon({ icon, ...props }: { icon: PathwayIconName } & LucideProps) {
  const Icon = icons[icon];
  return <Icon {...props} />;
}
