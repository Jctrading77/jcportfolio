import { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline";
};

export default function Button({ variant = "primary", className = "", ...props }: Props) {
  const base = "inline-flex items-center rounded-md text-sm px-4 py-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed";
  const styles =
    variant === "primary"
      ? "border border-neutral-700 bg-neutral-800 hover:bg-neutral-700"
      : "border border-neutral-700 hover:bg-neutral-800";
  return <button className={`${base} ${styles} ${className}`} {...props} />;
}