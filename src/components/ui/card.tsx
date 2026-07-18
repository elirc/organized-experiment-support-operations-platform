import { cn } from "@/lib/cn";

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-3xl border border-border bg-surface/90 p-5 shadow-[0_18px_60px_rgba(23,33,44,0.08)] backdrop-blur",
        className,
      )}
    >
      {children}
    </section>
  );
}
