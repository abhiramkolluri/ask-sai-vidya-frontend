import React, { useEffect, useRef, useState } from "react";
import { MdClose, MdOutlineAutoStories, MdOutlineHighlight, MdGroupAdd, MdEdit } from "react-icons/md";
import { IoChatbubbleEllipsesOutline } from "react-icons/io5";
import {
  getHighlightPreviewText,
  hasHighlightComment,
} from "../../helpers/highlightUtils";

const PREVIEW_LENGTH = 220;

// Exported so the SideNav's "Highlights & Notes" section can preview a
// discourse's annotations inline without re-implementing this styling (active
// ring, comment badge, truncation). Everything else here still uses it locally.
export function HighlightCard({
  highlight,
  activeHighlightId,
  onHighlightClick,
  onRemoveHighlight,
  variant = "highlight",
  readOnly = false,
  // Optional. Shows a "copy to study group" action on the card.
  onAddToGroup,
  // Optional. Enables editing the comment in place: (highlight, text) => Promise<bool>.
  onEditComment,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const isActive = activeHighlightId === highlight.id;
  const preview = getHighlightPreviewText(highlight, PREVIEW_LENGTH);
  const commentText = typeof highlight.comment === "string" ? highlight.comment.trim() : "";
  const isClickable = !readOnly && onHighlightClick;

  return (
    <div
      className={`font-ui bg-white p-3.5 rounded-lg border transition-all duration-200 ${
        isClickable ? "cursor-pointer" : ""
      } ${
        isActive
          ? "border-orange-400 shadow-md ring-2 ring-orange-100"
          : "border-orange-100" + (isClickable ? " hover:border-orange-200 hover:shadow-sm" : "")
      }`}
      onClick={isClickable ? () => onHighlightClick(highlight) : undefined}
    >
      <div className="min-w-0">
          {variant === "comment" ? (
            <>
              {editing ? (
                <div className="mb-2" onClick={(e) => e.stopPropagation()}>
                  <textarea
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={3}
                    className="w-full resize-none rounded-md border border-orange-200 p-2 text-[16px] outline-none focus:ring-2 focus:ring-orange-100"
                  />
                  <div className="mt-1.5 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-3 py-1.5 text-[14px] text-gray-600 rounded hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!draft.trim() || savingEdit}
                      onClick={async () => {
                        setSavingEdit(true);
                        const ok = await onEditComment(highlight, draft.trim());
                        setSavingEdit(false);
                        if (ok !== false) setEditing(false);
                      }}
                      className="px-3 py-1.5 text-[14px] font-semibold text-white bg-[#BC5B01] rounded hover:bg-orange-600 disabled:opacity-50"
                    >
                      {savingEdit ? "Saving…" : "Save"}
                    </button>
                  </div>
                </div>
              ) : (
                <p
                  className="text-[12pt] text-gray-900 leading-relaxed break-words mb-2"
                  style={{ fontFamily: "'EB Garamond', serif" }}
                >
                  {commentText}
                </p>
              )}
              {preview ? (
                <blockquote className="border-l-2 border-orange-300 pl-2.5 py-0.5">
                  <p
                    className="text-[11pt] italic leading-relaxed text-gray-700 break-words"
                    style={{ fontFamily: "'EB Garamond', serif" }}
                  >
                    "{preview}"
                  </p>
                </blockquote>
              ) : (
                <p className="text-[14px] text-gray-600">Selected passage unavailable</p>
              )}
            </>
          ) : (
            <blockquote className="border-l-2 border-orange-300 pl-3 py-0.5">
              <p
                className="text-[12pt] leading-relaxed text-gray-900 break-words"
                style={{ fontFamily: "'EB Garamond', serif" }}
              >
                {preview || "Selected passage unavailable"}
              </p>
            </blockquote>
          )}

        <div className="mt-2 flex items-end justify-between gap-2">
          <div className="min-w-0">
          {(highlight.author_name || highlight.edited_by_name) && (
            <p className="text-[14px] text-gray-700">
              {highlight.author_name && <span className="font-medium">{highlight.author_name}</span>}
              {highlight.edited_by_name && <span> · edited by {highlight.edited_by_name}</span>}
            </p>
          )}
          {highlight.timestamp && (
            <p className={`text-[13px] text-gray-600 tabular-nums ${highlight.author_name ? "mt-0.5" : ""}`}>
              {new Date(highlight.timestamp).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          )}
          </div>

          <div className="-mb-1 -mr-1 flex flex-shrink-0 items-center">
        {(onAddToGroup || (onEditComment && highlight.can_edit !== false && variant === "comment" && !editing)) && (
          <div className="flex items-center">
            {onEditComment && highlight.can_edit !== false && variant === "comment" && !editing && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDraft(commentText);
                  setEditing(true);
                }}
                className="text-gray-500 hover:text-[#BC5B01] transition-colors p-1.5 rounded"
                title="Edit comment"
                aria-label="Edit comment"
              >
                <MdEdit size={18} />
              </button>
            )}
            {onAddToGroup && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToGroup(highlight);
                }}
                className="text-gray-500 hover:text-[#BC5B01] transition-colors p-1.5 rounded"
                title="Add to study group"
                aria-label="Add to a study group"
              >
                <MdGroupAdd size={19} />
              </button>
            )}
          </div>
        )}
        {onRemoveHighlight && highlight.can_remove !== false && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemoveHighlight(highlight.id);
            }}
            className="text-gray-500 hover:text-red-600 transition-colors flex-shrink-0 p-1.5 rounded"
            title="Remove"
            type="button"
          >
            <MdClose size={18} />
          </button>
        )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TabBar({ activeTab, onTabChange, highlightCount, commentCount }) {
  return (
    <div className="flex border-b border-orange-200/50 bg-white/40">
      <button
        type="button"
        onClick={() => onTabChange("highlights")}
        className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-3 text-[15px] font-medium transition-colors border-b-2 ${
          activeTab === "highlights"
            ? "border-[#BC5B01] text-[#BC5B01] bg-orange-50/60"
            : "border-transparent text-gray-700 hover:text-gray-900 hover:bg-orange-50/30"
        }`}
      >
        <MdOutlineHighlight size={17} />
        Highlights
        {highlightCount > 0 && (
          <span className="text-[13px] bg-orange-100 text-[#BC5B01] px-1.5 py-0.5 rounded-full">
            {highlightCount}
          </span>
        )}
      </button>
      <div className="w-px bg-orange-200/60 self-stretch my-2" aria-hidden="true" />
      <button
        type="button"
        onClick={() => onTabChange("comments")}
        className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-3 text-[15px] font-medium transition-colors border-b-2 ${
          activeTab === "comments"
            ? "border-[#BC5B01] text-[#BC5B01] bg-orange-50/60"
            : "border-transparent text-gray-700 hover:text-gray-900 hover:bg-orange-50/30"
        }`}
      >
        <IoChatbubbleEllipsesOutline size={17} />
        Comments
        {commentCount > 0 && (
          <span className="text-[13px] bg-orange-100 text-[#BC5B01] px-1.5 py-0.5 rounded-full">
            {commentCount}
          </span>
        )}
      </button>
    </div>
  );
}

export function HighlightsTabbedPanel({
  highlights = [],
  onHighlightClick,
  onRemoveHighlight,
  activeHighlightId = null,
  readOnly = false,
  showHeader = true,
  listClassName = "overflow-y-auto p-3 space-y-2.5 flex-1 min-h-0",
  defaultTab = "highlights",
  onAddToGroup,
  onEditComment,
}) {
  const [activeTab, setActiveTab] = useState(defaultTab);

  const highlightOnlyItems = highlights.filter((h) => !hasHighlightComment(h));
  const commentItems = highlights.filter((h) => hasHighlightComment(h));
  const visibleItems = activeTab === "comments" ? commentItems : highlightOnlyItems;

  // When a new item is added, jump to its tab so it's visible immediately.
  // Otherwise adding a comment while on the Highlights tab looks like nothing
  // happened ("comment didn't populate") because it lands on the other tab.
  const prevCounts = useRef({ h: highlightOnlyItems.length, c: commentItems.length });
  useEffect(() => {
    const h = highlightOnlyItems.length;
    const c = commentItems.length;
    if (c > prevCounts.current.c) {
      setActiveTab("comments");
    } else if (h > prevCounts.current.h) {
      setActiveTab("highlights");
    }
    prevCounts.current = { h, c };
  }, [highlightOnlyItems.length, commentItems.length]);

  const emptyMessage =
    activeTab === "comments"
      ? "No comments on this discourse yet."
      : "No highlights on this discourse yet.";

  return (
    <>
      {showHeader && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-orange-200/50 bg-gradient-to-r from-orange-50 to-[#FEF4EB] flex-shrink-0">
          <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
            <MdOutlineAutoStories size={18} className="text-orange-400" />
            Highlights & Comments
          </h3>
        </div>
      )}

      <TabBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        highlightCount={highlightOnlyItems.length}
        commentCount={commentItems.length}
      />

      <div className={listClassName}>
        {visibleItems.length > 0 ? (
          visibleItems.map((highlight) => (
            <HighlightCard
              key={highlight.id || highlight.timestamp}
              highlight={highlight}
              activeHighlightId={activeHighlightId}
              onHighlightClick={onHighlightClick}
              onRemoveHighlight={onRemoveHighlight}
              variant={activeTab === "comments" ? "comment" : "highlight"}
              readOnly={readOnly}
              onAddToGroup={onAddToGroup}
              onEditComment={onEditComment}
            />
          ))
        ) : (
          <p className="text-base text-gray-700 text-center py-6 px-3 leading-relaxed">
            {highlights.length === 0
              ? "Select text in the discourse to add a highlight or comment."
              : emptyMessage}
          </p>
        )}
      </div>
    </>
  );
}

// The reader's notes: a panel beside the text that stays in view while reading
// (lg and up), or a bottom sheet the toolbar opens on smaller screens.
export default function HighlightsSidebar({
  highlights = [],
  onHighlightClick,
  onRemoveHighlight,
  activeHighlightId = null,
  onAddToGroup,
  onEditComment,
  title = "Highlights & Comments",
  // The panel beside the text, and the bottom sheet, open independently.
  docked = true,
  onDockedChange = () => {},
  open = false,
  onOpenChange = () => {},
  // Whether saved highlights are painted in the discourse text.
  showInText = true,
  onShowInTextChange,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleEscape = (event) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open, onOpenChange]);

  const panel = (onClose) => (
    <>
      <div className="flex flex-shrink-0 items-center justify-between gap-2 px-4 pt-2 pb-1">
        <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
          <MdOutlineAutoStories size={20} className="flex-shrink-0 text-[#BC5B01]" />
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="-mr-2 rounded p-2 text-gray-600 hover:bg-orange-100 hover:text-gray-900"
          title="Close"
          aria-label="Close highlights and comments"
        >
          <MdClose size={20} />
        </button>
      </div>

      {onShowInTextChange && (
        <button
          type="button"
          role="switch"
          aria-checked={showInText}
          onClick={() => onShowInTextChange(!showInText)}
          className="flex flex-shrink-0 items-center gap-2.5 px-4 pb-3 text-left text-[15px] text-gray-700 hover:text-gray-900"
        >
          <span
            aria-hidden="true"
            className={`relative inline-block h-5 w-9 shrink-0 rounded-full transition-colors ${
              showInText ? "bg-[#BC5B01]" : "bg-gray-400"
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                showInText ? "left-[18px]" : "left-0.5"
              }`}
            />
          </span>
          Show in the text
        </button>
      )}

      <HighlightsTabbedPanel
        highlights={highlights}
        onHighlightClick={(highlight) => {
          onOpenChange(false); // the sheet would cover the passage
          onHighlightClick?.(highlight);
        }}
        onRemoveHighlight={onRemoveHighlight}
        activeHighlightId={activeHighlightId}
        showHeader={false}
        onAddToGroup={onAddToGroup}
        onEditComment={onEditComment}
      />
    </>
  );

  return (
    <>
      <aside
        aria-label={title}
        className={`font-ui sticky top-[50px] hidden h-[calc(100vh-50px)] w-[310px] flex-shrink-0 flex-col overflow-hidden border-l border-orange-200/60 bg-[#FEF4EB] ${
          docked ? "lg:flex" : ""
        }`}
      >
        {panel(() => onDockedChange(false))}
      </aside>

      {/* Stays mounted: unmounting fixed overlays leaves ghost paint on iOS Safari. */}
      <div
        className={`fixed inset-0 z-[60] flex flex-col justify-end transition-opacity duration-300 lg:hidden ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none invisible opacity-0"
        }`}
        aria-hidden={!open}
      >
        <button
          type="button"
          aria-label="Dismiss highlights and comments"
          tabIndex={open ? 0 : -1}
          className="absolute inset-0 bg-black/40"
          onClick={() => onOpenChange(false)}
        />
        <div className="font-ui safe-area-pb relative flex max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl border-t border-orange-200/60 bg-[#FEF4EB] shadow-2xl">
          {panel(() => onOpenChange(false))}
        </div>
      </div>
    </>
  );
}

export function HighlightsList({
  highlights = [],
  onHighlightClick,
  onRemoveHighlight,
  activeHighlightId = null,
  maxHeight = "max-h-64",
  title = "Your Highlights & Comments",
}) {
  if (highlights.length === 0) return null;

  return (
    <div
      className={`font-ui bg-[#FEF4EB] p-4 rounded-xl border border-orange-200/60 ${maxHeight} flex flex-col`}
    >
      <h3 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-2 flex-shrink-0">
        <MdOutlineAutoStories size={16} className="text-orange-400" />
        {title}
        <span className="text-xs font-medium text-orange-500 bg-orange-100 px-1.5 py-0.5 rounded-full">
          {highlights.length}
        </span>
      </h3>
      <div className="space-y-2.5 overflow-y-auto flex-1 min-h-0">
        {highlights.map((highlight) => (
          <HighlightCard
            key={highlight.id}
            highlight={highlight}
            activeHighlightId={activeHighlightId}
            onHighlightClick={onHighlightClick}
            onRemoveHighlight={onRemoveHighlight}
            variant={hasHighlightComment(highlight) ? "comment" : "highlight"}
          />
        ))}
      </div>
    </div>
  );
}
