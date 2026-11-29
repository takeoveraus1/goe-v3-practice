import type { ReactNode } from "react";
import { FieldError } from "@/components/ui/field";
import { cn } from "@/lib/cn";

export interface Choice {
  value: string;
  label: ReactNode;
  /** Extra classes for the checked state (defaults to the accent colour). */
  checked?: string;
}

const DEFAULT_CHECKED = "peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent";

/**
 * A row of big tappable options backed by real radio buttons (or checkboxes),
 * so it works without JavaScript and with a keyboard.
 */
export function ChoiceChips({
  name,
  legend,
  hint,
  choices,
  defaultValue,
  value,
  onChange,
  multiple = false,
  defaultValues,
  error,
  columns,
  size = "md",
}: {
  name: string;
  legend: ReactNode;
  hint?: ReactNode;
  choices: Choice[];
  defaultValue?: string | null;
  value?: string;
  onChange?: (value: string) => void;
  multiple?: boolean;
  defaultValues?: readonly string[];
  error?: string;
  columns?: number;
  size?: "sm" | "md";
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="text-sm font-medium text-ink-2">{legend}</legend>
      {hint ? <p className="mt-0.5 text-xs text-ink-3">{hint}</p> : null}
      <div
        className={cn("mt-2 gap-2", columns ? "grid" : "flex flex-wrap")}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      >
        {choices.map((choice) => (
          <label key={choice.value} className="relative min-w-0">
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={choice.value}
              {...(value !== undefined
                ? { checked: value === choice.value, onChange: () => onChange?.(choice.value) }
                : { defaultChecked: multiple ? defaultValues?.includes(choice.value) : defaultValue === choice.value })}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex cursor-pointer items-center justify-center rounded-lg border border-line-strong bg-surface-2 px-3 text-center font-medium text-ink-2 transition-colors hover:border-ink-3",
                size === "sm" ? "min-h-10 py-1.5 text-xs leading-tight" : "min-h-11 py-2 text-sm",
                "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
                choice.checked ?? DEFAULT_CHECKED,
              )}
            >
              {choice.label}
            </span>
          </label>
        ))}
      </div>
      <FieldError id={`${name}-error`}>{error}</FieldError>
    </fieldset>
  );
}
