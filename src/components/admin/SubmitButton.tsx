"use client";

import { useFormStatus } from "react-dom";
import { cx } from "@/lib/utils";

/** Botón de envío con estado de carga y confirmación opcional (acciones irreversibles). */
export function SubmitButton({ children, pendingText = "Guardando…", className, confirm, name, value, disabled }: {
  children: React.ReactNode; pendingText?: string; className?: string; confirm?: string; name?: string; value?: string; disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending || disabled} data-loading={pending}
      className={cx("btn btn-sm", className ?? "btn-primary")}
      onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {pending ? pendingText : children}
    </button>
  );
}
