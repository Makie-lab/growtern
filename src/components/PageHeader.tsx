/** Manual-style page header: pixel title on the left, serif standfirst on the right, dithered rule below. */
export default function PageHeader({
  eyebrow,
  title,
  accent,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-10 mb-6">
        <div className="min-w-0">
          <p className="eyebrow mb-3">{eyebrow}</p>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl break-words">
            {title}
            {accent && <> {accent}</>}
          </h1>
        </div>
        {description && (
          <p className="text-[15px] leading-relaxed md:text-right md:max-w-sm opacity-80 flex-shrink-0">{description}</p>
        )}
      </div>
      <div className="ms-rule" aria-hidden />
      {children}
    </header>
  );
}
