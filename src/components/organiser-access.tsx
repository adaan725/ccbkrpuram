import { useEffect, useRef, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StaffLoginForm, type StaffLoginKind } from "@/components/staff-login-form";

const HOLD_MS = 900;

/**
 * Long-press detector used to open the organiser sign-in from the homepage logo.
 * Nothing on the student site links to the organiser area, so this gesture is the
 * only visible way in; the logo's own click is swallowed once the hold has fired.
 */
export function useLongPress(onLongPress: () => void, ms = HOLD_MS) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(false);

  function clear() {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }

  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0 && e.button !== -0 && e.pointerType === "mouse" && e.button !== 0) return;
      fired.current = false;
      clear();
      timer.current = setTimeout(() => {
        fired.current = true;
        onLongPress();
      }, ms);
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onClickCapture: (e: React.MouseEvent) => {
      if (fired.current) {
        e.preventDefault();
        e.stopPropagation();
        fired.current = false;
      }
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
  };
}

export function OrganiserAccess({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [kind, setKind] = useState<StaffLoginKind>("admin");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Organiser sign in" className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/85 p-4 backdrop-blur-sm sm:items-center">
      <button type="button" aria-label="Close organiser sign in" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default" tabIndex={-1} />
      <div className="relative w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <ShieldCheck className="h-8 w-8 text-primary" />
            <h2 className="mt-3 text-2xl font-bold">Organiser access</h2>
            <p className="mt-1 text-sm text-muted-foreground">Sign in with the ID your organiser gave you.</p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></Button>
        </div>
        <div role="tablist" aria-label="Organiser sign-in type" className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-border p-1">
          {(["admin", "staff"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {k === "admin" ? "Admin" : "Staff"}
            </button>
          ))}
        </div>
        <StaffLoginForm kind={kind} onDone={onClose} />
        <Button type="button" variant="ghost" className="mt-4 w-full" onClick={onClose}>Back to home</Button>
      </div>
    </div>
  );
}
