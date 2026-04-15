export default function PixelText({
  text,
  size = "md",
  className = "",
}: {
  text: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = { sm: "text-xs", md: "text-sm", lg: "text-2xl" };
  return (
    <span className={`font-display text-sky-600 ${sizes[size]} ${className}`}>
      {text}
    </span>
  );
}
