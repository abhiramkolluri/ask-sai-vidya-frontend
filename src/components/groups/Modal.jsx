import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { MdClose } from "react-icons/md";

// Shared dialog shell for the study-group features: overlay, card, Escape and
// backdrop to close (unless `dismissible` is false), portalled to <body> so it
// is never clipped by the sidebar's overflow.
export default function Modal({ open, onClose, title, children, dismissible = true, maxWidth = "max-w-md" }) {
  useEffect(() => {
    if (!open || !dismissible) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
      onClick={dismissible ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : undefined}
        className={`font-ui w-full ${maxWidth} max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-2xl animate-fadeIn`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-orange-100 bg-gradient-to-r from-orange-50 to-white px-5 py-4">
          <h3 className="text-base font-semibold text-gray-800">{title}</h3>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-gray-400 hover:text-gray-700"
              aria-label="Close"
            >
              <MdClose size={18} />
            </button>
          )}
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function PrimaryButton({ children, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`rounded-lg bg-[#BC5B01] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
