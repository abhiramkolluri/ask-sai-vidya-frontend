import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FaSpinner } from "react-icons/fa";
import { GoArrowUpRight } from "react-icons/go";
import { BsBookmarkFill, BsTrash } from "react-icons/bs";
import DecorativeBackground from "../common/DecorativeBackground";
import { formatCollection } from "../../helpers/formatCollection";
import { useSavedDiscourses } from "../../contexts/SavedDiscoursesContext";
import { MdGroupAdd } from "react-icons/md";
import { useStudyGroups, discoursePayload } from "../../contexts/StudyGroupsContext";
import { useAuth } from "../../contexts/AuthContext";
import ExportDialog from "../export/ExportDialog";
import { MAX_EXPORT, sourcesFromSaved } from "../export/useExport";

// Question-context strings that are placeholders rather than real questions.
const HIDDEN_CONTEXTS = new Set([
  "",
  "No question provided",
  "From blog page",
  "Browsing discourses",
]);

function isRealContext(ctx) {
  return ctx && !HIDDEN_CONTEXTS.has(ctx.trim());
}

// ─── Highlights & annotations ───────────────────────────────────────────────────

function Highlights({ highlights }) {
  if (!highlights || highlights.length === 0) return null;
  return (
    <div className="mt-4 rounded-xl border border-orange-100 bg-[#FFFBF8] p-4">
      <h3
        className="mb-3 text-base font-semibold text-gray-800"
        style={{ fontFamily: "'EB Garamond', serif" }}
      >
        Your Highlights &amp; Comments ({highlights.length})
      </h3>
      <div className="space-y-3">
        {highlights.map((highlight, idx) => (
          <div
            key={highlight.id || idx}
            className="rounded-lg border border-orange-100/80 bg-white p-3.5"
          >
            {highlight.comment && (
              <p
                className="text-base text-gray-800 leading-relaxed mb-2.5"
                style={{ fontFamily: "'EB Garamond', serif" }}
              >
                {highlight.comment}
              </p>
            )}
            <blockquote className="border-l-2 border-orange-300 pl-3 py-0.5">
              <p
                className="text-[15px] leading-relaxed text-gray-600"
                style={{ fontFamily: "'EB Garamond', serif" }}
              >
                "{highlight.text}"
              </p>
            </blockquote>
            {highlight.timestamp && (
              <p className="mt-2 text-xs text-gray-400">
                {new Date(highlight.timestamp).toLocaleString()}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Saved discourse card ───────────────────────────────────────────────────────

function SavedDiscourseCard({ saved, onRemove, selected, onToggleSelect }) {
  const { discourse, question_context, saved_at } = saved;
  const { openAddToGroup } = useStudyGroups();

  // Saved titles are stored as `Title of "Collection"`; split so we can show the
  // discourse title above and its source below, like the Questions tab.
  const titleMatch = (discourse.title || "").match(/^(.*?) of "(.*)"$/);
  const discTitle = titleMatch ? titleMatch[1] : discourse.title;
  const discSource = titleMatch ? titleMatch[2] : "";

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4 sm:p-6 shadow-sm transition hover:border-orange-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelect(saved.id)}
          aria-label={`Select ${discTitle}`}
          className="mt-1.5 h-5 w-5 shrink-0 cursor-pointer accent-[#BC5B01]"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg sm:text-xl font-bold text-gray-900 break-words">{discTitle}</h2>
          {discSource && (
            <p className="text-base sm:text-lg text-gray-600 break-words">{formatCollection(discSource)}</p>
          )}
          {saved_at && (
            <p className="mt-1 text-sm text-gray-500">
              Saved {new Date(saved_at).toLocaleDateString()}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() =>
              openAddToGroup({
                kind: "discourse",
                label: discTitle,
                payload: discoursePayload({ savedId: saved.id }),
              })
            }
            title="Add to study group"
            aria-label="Add to a study group"
            className="rounded p-2.5 sm:p-2 text-[#BC5B01] transition-colors hover:bg-orange-100"
          >
            <MdGroupAdd size={20} />
          </button>
          <button
            onClick={() => onRemove(saved.id)}
            title="Remove from saved"
            className="rounded p-2.5 sm:p-2 text-red-600 transition-colors hover:bg-red-100"
          >
            <BsTrash size={18} />
          </button>
        </div>
      </div>

      {isRealContext(question_context) && (
        <div className="mt-3 rounded bg-orange-50 p-3">
          <p className="text-base text-gray-800">
            <strong>You discovered this while asking:</strong>
          </p>
          <p className="mt-1 text-base italic text-gray-800">
            "{question_context}"
          </p>
        </div>
      )}

      <Highlights highlights={discourse.highlights} />

      {discourse.source_url && (
        <div className="mt-4">
          <Link
            to={discourse.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded bg-[#BC5B01] px-4 py-2 text-white transition-colors hover:bg-orange-600"
          >
            View Full Discourse
            <GoArrowUpRight size={18} />
          </Link>
        </div>
      )}
    </div>
  );
}

// ─── Main BrowseTab ─────────────────────────────────────────────────────────────

export default function BrowseTab() {
  const { savedDiscourses, loadingSaved, unsaveDiscourse } =
    useSavedDiscourses();
  const { user } = useAuth();
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [showExport, setShowExport] = useState(false);

  const toggleSelect = (id) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  // Nothing ticked means the most recent ones; the list is newest first.
  const selected = savedDiscourses.filter((s) => selectedIds.has(s.id));
  const exportItems = (selected.length ? selected : savedDiscourses).slice(0, MAX_EXPORT);

  return (
    <div className="relative isolate h-full overflow-hidden">
      <DecorativeBackground />
      <div className="h-full overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="mb-5 sm:mb-6 text-center px-2">
        <h1
          className="text-2xl sm:text-3xl font-semibold text-gray-800"
          style={{ fontFamily: "'EB Garamond', serif" }}
        >
          Browse Saved Discourses
        </h1>
        <p className="mt-1 text-sm sm:text-base text-gray-800">
          Your saved discourses, with your highlights and comments.
        </p>
      </div>

      {loadingSaved && (
        <div className="flex justify-center py-16">
          <FaSpinner className="animate-spin text-orange-400" size={28} />
        </div>
      )}

      {!loadingSaved && savedDiscourses.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center text-gray-800">
          <BsBookmarkFill size={40} className="mb-3 text-primary/40" />
          <p className="text-lg">No saved discourses yet</p>
          <p className="mt-1 text-base text-gray-800">
            Click the bookmark icon on any discourse to save it.
          </p>
        </div>
      )}

      {!loadingSaved && savedDiscourses.length > 0 && (
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-base text-gray-700">
              {selected.length
                ? `${selected.length} selected${selected.length > MAX_EXPORT ? ` (the first ${MAX_EXPORT} will be used)` : ""}`
                : savedDiscourses.length <= MAX_EXPORT
                ? "Uses all of them, or only the ones you tick."
                : `Uses the latest ${MAX_EXPORT}, or only the ones you tick.`}
            </p>
            <button
              type="button"
              onClick={() => setShowExport(true)}
              disabled={!user?.token}
              className="rounded-lg bg-primary px-4 py-2 text-base font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
            >
              Create slides or a document
            </button>
          </div>
          {savedDiscourses.map((saved) => (
            <SavedDiscourseCard
              key={saved.id}
              saved={saved}
              onRemove={unsaveDiscourse}
              selected={selectedIds.has(saved.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      )}
      </div>
      {showExport && (
        <ExportDialog
          open
          onClose={() => setShowExport(false)}
          sources={sourcesFromSaved(exportItems)}
          token={user?.token}
          sourceLabel={`From ${exportItems.length} saved discourse${exportItems.length === 1 ? "" : "s"} and your highlights`}
        />
      )}
    </div>
  );
}
