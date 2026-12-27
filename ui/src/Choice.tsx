/** Every option as a button you can see and press, in place of a dropdown. "even" splits the row equally; "wrap" lets longer names flow. */
export function Choice({ label, value, options, onChange, layout = "even" }: { label: string; value: string; options: (string | [string, string])[]; onChange: (v: string) => void; layout?: "even" | "wrap" }) {
  return (
    <div className={`pick pick-${layout}`} role="group" aria-label={label}>
      {options.map((o) => {
        const [v, text] = typeof o === "string" ? [o, o] : o;
        return <button key={v} type="button" className={v === value ? "on" : ""} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>;
      })}
    </div>
  );
}
