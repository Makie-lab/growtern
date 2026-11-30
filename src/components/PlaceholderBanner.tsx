import { FlaskConical } from "lucide-react";

/** Shown on every page while the app runs on the placeholder data (`npm run placeholder:start`). */
export default function PlaceholderBanner({ children }: { children?: React.ReactNode }) {
  return (
    <div role="note" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs leading-relaxed flex gap-2">
      <FlaskConical size={15} className="flex-shrink-0 text-amber-600 mt-0.5" />
      <div>
        <p>
          <strong>Placeholder data.</strong> Every account, answer and result here is made up to show how the system works. None of it is study data.
        </p>
        {children}
      </div>
    </div>
  );
}
