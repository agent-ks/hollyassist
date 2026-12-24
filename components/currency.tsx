import { CURRENCIES } from "@/lib/options";

export function CurrencyField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      <span>Currency</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
      </select>
    </label>
  );
}
