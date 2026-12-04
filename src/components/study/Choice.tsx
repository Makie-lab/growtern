/** A radio button or checkbox with its label, used throughout Questionnaire A. */
export default function Choice({
  checked,
  onChange,
  children,
  name,
  type = "radio",
}: {
  checked: boolean;
  onChange: () => void;
  children: React.ReactNode;
  name: string;
  type?: "radio" | "checkbox";
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors text-sm ${
        checked ? "border-[var(--accent)] bg-[var(--tint)]" : "border-[var(--hairline)] hover:bg-[var(--tint)]"
      }`}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="mt-0.5 accent-[var(--accent)] w-4 h-4 flex-shrink-0" />
      <span className="leading-relaxed">{children}</span>
    </label>
  );
}
