interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: "primary" | "outline";
  className?: string;
  disabled?: boolean;
}

export default function Button({
  label,
  onClick,
  variant = "primary",
  className = "",
  disabled = false,
}: ButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        rounded-full px-8 py-3 font-body font-semibold transition-all duration-150
        disabled:opacity-50 disabled:cursor-not-allowed
        ${
          variant === "primary"
            ? "bg-sky-400 text-white hover:bg-sky-500 hover:scale-[1.03] active:scale-[0.98]"
            : "bg-transparent text-sky-600 border-2 border-sky-300 hover:bg-sky-100"
        }
        ${className}
      `}
    >
      {label}
    </button>
  );
}
