import { useState, type ReactNode } from "react";
import { Icon } from "./Icon";

interface SegmentedProps<Value extends string | number> {
  label: string;
  options: ReadonlyArray<{ value: Value; label: string }>;
  value: Value;
  onChange: (value: Value) => void;
}

/** A row of mutually exclusive buttons, like "New | Saved". */
export function Segmented<Value extends string | number>({ label, options, value, onChange }: SegmentedProps<Value>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

interface ChipGroupProps<Value extends string> {
  options: ReadonlyArray<Value>;
  selected: Value[];
  onChange: (selected: Value[]) => void;
}

/** Chips the user can switch on and off, like level or category. */
export function ChipGroup<Value extends string>({ options, selected, onChange }: ChipGroupProps<Value>) {
  const toggle = (option: Value) => onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option]);

  return (
    <div className="chips">
      {options.map((option) => (
        <button key={option} className="chip" aria-pressed={selected.includes(option)} onClick={() => toggle(option)}>
          {selected.includes(option) && <Icon name="check" />}
          {option}
        </button>
      ))}
    </div>
  );
}

interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, checked, onChange }: SwitchProps) {
  return <button className="switch" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />;
}

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

export function Stepper({ label, value, min, max, onChange }: StepperProps) {
  return (
    <div className="stepper">
      <button aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Icon name="minus" /></button>
      <output aria-label={label}>{value}</output>
      <button aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Icon name="plus" /></button>
    </div>
  );
}

interface KeywordEditorProps {
  title: string;
  hint: string;
  keywords: string[];
  onChange: (keywords: string[]) => void;
  /** "exclude" draws the chips in red. */
  variant?: "include" | "exclude";
}

/** A list of removable keyword chips with a small form to add more. */
export function KeywordEditor({ title, hint, keywords, onChange, variant = "include" }: KeywordEditorProps) {
  const [draft, setDraft] = useState("");

  const addKeyword = () => {
    const keyword = draft.trim().toLowerCase();
    if (keyword && !keywords.includes(keyword)) onChange([...keywords, keyword]);
    setDraft("");
  };

  return (
    <Group title={title} hint={hint}>
      <div className="chips">
        {keywords.map((keyword) => (
          <button key={keyword} className={`chip removable ${variant === "exclude" ? "exclude" : ""}`} aria-label={`Remove ${keyword}`} onClick={() => onChange(keywords.filter((item) => item !== keyword))}>
            {keyword}
            <Icon name="x" />
          </button>
        ))}
      </div>
      <div className="field">
        <input value={draft} placeholder="Add a keyword" aria-label={title} maxLength={40} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && addKeyword()} />
        <button onClick={addKeyword}><Icon name="plus" />Add</button>
      </div>
    </Group>
  );
}

interface GroupProps {
  title: string;
  hint?: string;
  children: ReactNode;
}

/** A titled block of settings. */
export function Group({ title, hint, children }: GroupProps) {
  return (
    <section className="group">
      <h2>{title}</h2>
      {hint && <p>{hint}</p>}
      {children}
    </section>
  );
}

/** Loading, error and empty messages share one look. */
export function StateMessage({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <div className="state-message">
      {title && <strong style={{ display: "block", color: "var(--ink)" }}>{title}</strong>}
      {children}
    </div>
  );
}
