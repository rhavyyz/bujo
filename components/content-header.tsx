import type { ReactNode } from "react";

export function ContentHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border px-6">
      <div className="flex items-baseline gap-2">
        <h1 className="font-bold text-foreground">{title}</h1>
        {subtitle && <span className="label-sm">{subtitle}</span>}
      </div>
      <div>{actions}</div>
    </header>
  );
}
