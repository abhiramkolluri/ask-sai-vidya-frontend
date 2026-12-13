import React from "react";
import { createPortal } from "react-dom";
import { MdClose } from "react-icons/md";
import { useStudyGroups } from "../../contexts/StudyGroupsContext";

// Bottom-centre toasts for study-group actions ("Added to Gita study", "Saved
// — add to a study group?"). Replaces alert() in the new flows only.
export default function Toaster() {
  const ctx = useStudyGroups();
  if (!ctx || ctx.toasts.length === 0) return null;
  const { toasts, dismissToast } = ctx;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`font-ui pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${
            t.tone === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-orange-200 bg-white text-gray-800"
          }`}
        >
          <span className="flex-1">{t.message}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action.onClick();
                dismissToast(t.id);
              }}
              className="shrink-0 rounded-md px-2 py-1 font-semibold text-[#BC5B01] hover:bg-orange-50"
            >
              {t.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="shrink-0 text-gray-400 hover:text-gray-600"
            aria-label="Dismiss"
          >
            <MdClose size={16} />
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}
