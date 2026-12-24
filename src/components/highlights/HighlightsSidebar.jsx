import React, { useEffect, useRef, useState } from "react";
import { MdClose, MdOutlineAutoStories, MdOutlineHighlight, MdGroupAdd, MdEdit } from "react-icons/md";
import { IoChatbubbleEllipsesOutline, IoChevronDown } from "react-icons/io5";
import {
  getHighlightPreviewText,
  hasHighlightComment,
} from "../../helpers/highlightUtils";

const PREVIEW_LENGTH = 100;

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
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          {variant === "comment" ? (
            <>
              {editing ? (
                <div className="mb-2" onClick={(e) => e.stopPropagation()}>
                  <textarea
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={3}
                    className="w-full resize-none rounded-md border border-orange-200 p-2 text-[14px] outline-none focus:ring-2 focus:ring-orange-100"
                  />
                  <div className="mt-1.5 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-2.5 py-1 text-[12px] text-gray-600 rounded hover:bg-gray-100"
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
                      className="px-2.5 py-1 text-[12px] font-semibold text-white bg-[#BC5B01] rounded hover:bg-orange-600 disabled:opacity-50"
                    >
                      {savingEdit ? "Saving…" : "Save"}
                    </button>
                  </div>
                </div>
              ) : (
                <p
                  className="text-[15px] text-gray-800 leading-relaxed break-words mb-2"
                  style={{ fontFamily: "'EB Garamond', serif" }}
                >
                  {commentText}
                </p>
              )}
              {preview ? (
                <blockquote className="border-l-2 border-orange-300 pl-2.5 py-0.5">
                  <p
                    className="text-[13px] leading-relaxed text-gray-500 break-words"
                    style={{ fontFamily: "'EB Garamond', serif" }}
                  >
                    "{preview}"
                  </p>
                </blockquote>
              ) : (
                <p className="text-[12px] text-gray-400">Selected passage unavailable</p>
              )}
            </>
          ) : (
            <blockquote className="border-l-2 border-orange-300 pl-3 py-0.5">
              <p
                className="text-[15px] leading-relaxed text-gray-700 break-words"
                style={{ fontFamily: "'EB Garamond', serif" }}
              >
                {preview || "Selected passage unavailable"}
              </p>
            </blockquote>
          )}

          {(highlight.author_name || highlight.edited_by_name) && (
            <p className="text-[11px] text-gray-500 mt-2">
              {highlight.author_name && <span className="font-medium">{highlight.author_name}</span>}
              {highlight.edited_by_name && <span> · edited by {highlight.edited_by_name}</span>}
            </p>
          )}
          {highlight.timestamp && (
            <p className={`text-[11px] text-gray-400 tabular-nums ${highlight.author_name ? "mt-0.5" : "mt-2.5"}`}>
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

        {(onAddToGroup || (onEditComment && highlight.can_edit !== false && variant === "comment" && !editing)) && (
          <div className="flex flex-col gap-1 flex-shrink-0">
            {onEditComment && highlight.can_edit !== false && variant === "comment" && !editing && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDraft(commentText);
                  setEditing(true);
                }}
                className="text-gray-300 hover:text-[#BC5B01] transition-colors p-0.5 rounded"
                title="Edit comment"
                aria-label="Edit comment"
              >
                <MdEdit size={15} />
              </button>
            )}
            {onAddToGroup && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToGroup(highlight);
                }}
                className="text-gray-300 hover:text-[#BC5B01] transition-colors p-0.5 rounded"
                title="Add to study group"
                aria-label="Add to a study group"
              >
                <MdGroupAdd size={16} />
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
            className="text-gray-300 hover:text-red-500 transition-colors flex-shrink-0 p-0.5 rounded"
            title="Remove"
            type="button"
          >
            <MdClose size={16} />
          </button>
        )}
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
        className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors border-b-2 ${
          activeTab === "highlights"
            ? "border-orange-400 text-orange-600 bg-orange-50/60"
            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-orange-50/30"
        }`}
      >
        <MdOutlineHighlight size={14} />
        Highlights
        {highlightCount > 0 && (
          <span className="text-[10px] bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded-full">
            {highlightCount}
          </span>
        )}
      </button>
      <div className="w-px bg-orange-200/60 self-stretch my-2" aria-hidden="true" />
      <button
        type="button"
        onClick={() => onTabChange("comments")}
        className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors border-b-2 ${
          activeTab === "comments"
            ? "border-orange-400 text-orange-600 bg-orange-50/60"
            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-orange-50/30"
        }`}
      >
        <IoChatbubbleEllipsesOutline size={14} />
        Comments
        {commentCount > 0 && (
          <span className="text-[10px] bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded-full">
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
          <p className="text-[13px] text-gray-500 text-center py-6 px-3 leading-relaxed">
            {highlights.length === 0
              ? "Select text in the discourse to add a highlight or comment."
              : emptyMessage}
          </p>
        )}
      </div>
    </>
  );
}

// Sizing is kept in lockstep with OtherSearchResultsToggleButton
// (components/citations/OtherSearchResultsMenu.jsx) — the two pills sit on the
// same header row of the reader, so a padding/border/icon change here needs the
// same change there or they visibly mismatch.
function HighlightsToggleButton({ isOpen, onClick, totalCount, label = "Highlights & Comments" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`font-ui relative flex items-center gap-2 px-4 py-2 rounded-lg shadow-sm transition-all border-[1.5px] text-left ${
        isOpen
          ? "bg-orange-50 border-orange-300"
          : "bg-white border-orange-200/80 hover:bg-orange-50"
      }`}
      aria-label={isOpen ? "Hide highlights and comments" : "Show highlights and comments"}
      aria-expanded={isOpen}
    >
      <svg
        className="w-[18px] h-[18px] text-orange-500 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M4 6h16M4 12h16M4 18h16"
        />
      </svg>
      <span className="text-sm font-medium text-gray-800 whitespace-nowrap">
        {label}
      </span>
      <IoChevronDown
        size={16}
        className={`text-orange-400 transition-transform duration-200 flex-shrink-0 ${
          isOpen ? "rotate-180" : ""
        }`}
      />
      {!isOpen && totalCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 bg-orange-400 text-white text-[11px] font-bold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
          {totalCount}
        </span>
      )}
    </button>
  );
}

export default function HighlightsSidebar({
  highlights = [],
  onHighlightClick,
  onRemoveHighlight,
  activeHighlightId = null,
  defaultOpen = false,
  className = "",
  onAddToGroup,
  onEditComment,
  title = "Highlights & Comments",
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const prevCountRef = useRef(highlights.length);
  const prevCommentCountRef = useRef(0);
  const containerRef = useRef(null);

  useEffect(() => {
    const commentCount = highlights.filter((h) => hasHighlightComment(h)).length;
    const added = highlights.length > prevCountRef.current;

    if (added) {
      setIsOpen(true);
    } else if (commentCount > prevCommentCountRef.current) {
      setIsOpen(true);
    }

    prevCountRef.current = highlights.length;
    prevCommentCountRef.current = commentCount;
  }, [highlights]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const toggle = () => setIsOpen((prev) => !prev);
  const commentCount = highlights.filter((h) => hasHighlightComment(h)).length;
  const highlightOnlyCount = highlights.length - commentCount;

  const panelContent = (showCloseInHeader) => (
    <>
      {showCloseInHeader && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-orange-200/50 bg-gradient-to-r from-orange-50 to-[#FEF4EB] flex-shrink-0">
          <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
            <MdOutlineAutoStories size={18} className="text-orange-400" />
            {title}
          </h3>
          <button
            type="button"
            onClick={toggle}
            className="p-1 text-gray-400 hover:text-gray-600 rounded"
            aria-label="Close panel"
          >
            <MdClose size={18} />
          </button>
        </div>
      )}

      <HighlightsTabbedPanel
        key={`${commentCount}-${highlightOnlyCount}-${highlights.length}`}
        highlights={highlights}
        onHighlightClick={onHighlightClick}
        onRemoveHighlight={onRemoveHighlight}
        activeHighlightId={activeHighlightId}
        showHeader={!showCloseInHeader}
        onAddToGroup={onAddToGroup}
        onEditComment={onEditComment}
      />
    </>
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <HighlightsToggleButton
        isOpen={isOpen}
        onClick={toggle}
        totalCount={highlights.length}
        label={title}
      />

      {/* Mobile / tablet: bottom sheet so the panel isn't clipped in the header */}
      <div
        className={`lg:hidden fixed inset-0 z-[60] flex flex-col justify-end transition-opacity duration-300 ${
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!isOpen}
      >
        <button
          type="button"
          aria-label="Close highlights and comments"
          tabIndex={isOpen ? 0 : -1}
          className="absolute inset-0 bg-black/40"
          onClick={toggle}
        />
        <div className="relative font-ui flex flex-col bg-[#FEF4EB] border-t border-orange-200/60 rounded-t-2xl shadow-2xl overflow-hidden max-h-[min(85dvh,560px)] safe-area-pb">
          {panelContent(true)}
        </div>
      </div>

      {/* Desktop: dropdown below the toggle */}
      <div
        className={`hidden lg:block absolute left-0 top-full mt-2 w-[min(320px,calc(100vw-2rem))] z-50 origin-top transition-all duration-200 ease-out ${
          isOpen
            ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
            : "opacity-0 -translate-y-1 scale-[0.98] pointer-events-none"
        }`}
        aria-hidden={!isOpen}
      >
        <div className="font-ui flex flex-col bg-[#FEF4EB] border border-orange-200/60 rounded-xl shadow-lg overflow-hidden max-h-[min(70vh,520px)]">
          {panelContent(true)}
        </div>
      </div>
    </div>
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
