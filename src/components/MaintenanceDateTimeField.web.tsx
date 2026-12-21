import type { CSSProperties } from "react";

type MaintenanceDateTimeFieldProps = {
  mode: "date" | "time";
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export default function MaintenanceDateTimeField({
  mode,
  label,
  value,
  onChange,
}: MaintenanceDateTimeFieldProps) {
  return (
    <input
      aria-label={label}
      type={mode}
      step={mode === "time" ? 60 : undefined}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      onClick={(event) => {
        const input = event.currentTarget;
        if (typeof input.showPicker === "function") {
          input.showPicker();
        }
      }}
      style={inputStyle}
    />
  );
}

const inputStyle: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  minHeight: 44,
  padding: "10px 12px",
  border: "1px solid #CBD5E1",
  borderRadius: 9,
  backgroundColor: "#FFFFFF",
  color: "#0F172A",
  colorScheme: "light",
  fontSize: 14,
  fontFamily: "inherit",
};
