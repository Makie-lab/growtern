/** A plain HTML form posting to /api/admin/action (works without JavaScript). */
export default function AdminForm({
  action,
  returnTo,
  children,
  className = "glass-card p-5 space-y-3",
  upload = false,
}: {
  action: string;
  returnTo: string;
  children: React.ReactNode;
  className?: string;
  upload?: boolean;
}) {
  return (
    <form method="post" action="/api/admin/action" encType={upload ? "multipart/form-data" : undefined} className={className}>
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {children}
    </form>
  );
}
