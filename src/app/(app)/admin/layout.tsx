import { requireResearcher } from "@/lib/account";

export const dynamic = "force-dynamic";

/** Every page under /admin is for researcher accounts only. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireResearcher("/admin");
  return <>{children}</>;
}
