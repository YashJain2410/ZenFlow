import { useState, type ReactNode } from 'react';

export function LegacySection({ title, children }: { title: string; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <details className="rounded-xl border border-border p-4" onToggle={event => setIsOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">{title}</summary>
      {isOpen && <div className="mt-4">{children}</div>}
    </details>
  );
}
