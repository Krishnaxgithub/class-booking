import { useEffect } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

export default function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:p-10"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border border-bone/20 bg-panel p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-display text-4xl uppercase leading-none">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-bone/50 hover:text-bone">
            <X />
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
