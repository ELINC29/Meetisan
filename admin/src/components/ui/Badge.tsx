interface BadgeProps {
  label: string;
  variant?: "default" | "success" | "warning" | "danger" | "info" | "neutral";
  size?: "sm" | "md";
}

const VARIANT_STYLES: Record<string, string> = {
  default: "bg-orange-100 text-orange-800",
  success: "bg-green-100 text-green-800",
  warning: "bg-yellow-100 text-yellow-800",
  danger: "bg-red-100 text-red-800",
  info: "bg-blue-100 text-blue-800",
  neutral: "bg-gray-100 text-gray-700",
};

export function Badge({ label, variant = "default", size = "sm" }: BadgeProps) {
  const sizeClass = size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm";
  return (
    <span className={`inline-flex items-center font-medium rounded-full ${sizeClass} ${VARIANT_STYLES[variant]}`}>
      {label}
    </span>
  );
}
