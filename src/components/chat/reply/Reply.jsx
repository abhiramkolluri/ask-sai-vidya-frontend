import React, { useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  IoCopyOutline,
  IoDocumentTextOutline,
  IoLinkOutline,
  IoThumbsDownOutline,
  IoThumbsUpOutline,
} from "react-icons/io5";
import { BsBookmark, BsBookmarkFill } from "react-icons/bs";
import { MdGroupAdd } from "react-icons/md";
import { FaSpinner } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { apiRoute, submitFeedback } from "../../../helpers/apiRoute";
import { citationDate, citationLine } from "../../../helpers/citationLine";
import { normalizeSelectionText, getSelectionTextInContainer } from "../../../helpers/highlightUtils";

import Feedback from "../../feedback/Feedback";
import TextHighlightPopover from "../TextHighlightPopover";
import { useSavedDiscourses } from "../../../contexts/SavedDiscoursesContext";
import { useStudyGroups, discoursePayload } from "../../../contexts/StudyGroupsContext";
import FollowUpQuestions from "../../followups/FollowUpQuestions";
import StagedLotusLoader from "../../common/StagedLotusLoader";
import SearchGuidance from "./SearchGuidance";
import { buildSummaryLine } from "./traceSummary";
import ExportDialog from "../../export/ExportDialog";
import { sourcesFromCitations } from "../../export/useExport";

// Question words that keep a short query on the semantic route — a subset of the
// backend's list (search/query_planning.py::is_keyword_query), enough for the
// 1-2 token strings this is ever asked about.
const QUESTION_WORDS = new Set([
  "what", "why", "how", "when", "where", "who", "whom", "which", "whose",
  "is", "are", "was", "were", "am", "be", "do", "does", "did",
  "can", "could", "should", "would", "will", "shall", "may", "might", "must",
  "tell", "give", "show", "list", "find", "explain", "define", "describe",
  "compare", "summarize", "vs", "versus",
]);

// Mirrors the backend's keyword-route gate closely enough to pick loader copy
// BEFORE the response arrives. The backend is authoritative — this only decides
// which caption shows during the ~1s wait, so a disagreement costs a slightly
// off caption, never a wrong result.
function isBareTerm(question) {
  const q = (question || "").trim();
  if (!q || q.includes("?") || q.includes('"')) return false;
  const tokens = q.split(/\s+/).map((t) => t.replace(/^[^\w]+|[^\w]+$/g, "")).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 2) return false;
  return !tokens.some((t) => QUESTION_WORDS.has(t.toLowerCase()));
}

export default function Reply({
  question = "What the user asked?",
  reply,
  loading,
  onLinkClick,
  onReloadClick,
  onCopyClick,
  onSaveDiscourse,
  onUnsaveDiscourse,
  user = null,
  onHighlightChange = () => { },
  followUps = [],
  onFollowUpClick = () => { },
  onGenerateFollowups = () => { },
  followUpsLoading = false,
}) {
  const {
    isDiscourseBookmarked,
    saveHighlights,
    getDiscourseByTitle,
  } = useSavedDiscourses();
  const navigate = useNavigate();
  const { openAddToGroup, notify } = useStudyGroups();
  const [showFeedbackModal, setshowFeedbackModal] = useState(false);
  const [feedbackType, setFeedbackType] = useState(null); // 'up' or 'down'
  const [feedbackItem, setFeedbackItem] = useState(null); // the discourse feedback is for
  const [showExport, setShowExport] = useState(false);

  // Text selection and highlighting state
  const [showHighlightPopover, setShowHighlightPopover] = useState(false);
  const [popoverPosition, setPopoverPosition] = useState({ x: 0, y: 0 });
  const [selectedText, setSelectedText] = useState("");
  const [selectionRange, setSelectionRange] = useState(null);
  const [currentDiscourseId, setCurrentDiscourseId] = useState(null);
  const [highlights, setHighlights] = useState({}); // { discourseId: [{ id, text, comment, ... }] }
  const contentRefs = useRef({}); // Store refs for each discourse content
  const pinnedSelectedTextRef = useRef("");
  const selectionFrozenRef = useRef(false);
  const showPopoverRef = useRef(false);
  showPopoverRef.current = showHighlightPopover;

  const resolveSelectedText = useCallback(() => {
    const container = currentDiscourseId
      ? contentRefs.current[currentDiscourseId]
      : null;
    return (
      pinnedSelectedTextRef.current ||
      getSelectionTextInContainer(container) ||
      normalizeSelectionText(selectedText)
    );
  }, [currentDiscourseId, selectedText]);

  const handleCommentModeChange = useCallback(
    (frozen) => {
      selectionFrozenRef.current = frozen;
      if (frozen && currentDiscourseId) {
        const container = contentRefs.current[currentDiscourseId];
        const text =
          getSelectionTextInContainer(container) ||
          pinnedSelectedTextRef.current;
        if (text) {
          pinnedSelectedTextRef.current = text;
          setSelectedText(text);
        }
      }
    },
    [currentDiscourseId]
  );

  // Handle text selection in discourse content
  const handleTextSelection = (discourseId) => {
    const selection = window.getSelection();
    const selectedText = selection.toString().trim();

    if (selectedText.length > 0 && user && user.token) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      const contentContainer = contentRefs.current[discourseId];
      if (!contentContainer) return;

      const containerRect = contentContainer.getBoundingClientRect();
      const isDesktop = window.matchMedia('(min-width: 1024px)').matches;

      if (isDesktop) {
        setPopoverPosition({
          x: containerRect.right + 20,
          y: rect.top,
        });
      }

      setSelectedText(selectedText);
      pinnedSelectedTextRef.current = normalizeSelectionText(selectedText);
      setSelectionRange({
        startContainer: range.startContainer,
        startOffset: range.startOffset,
        endContainer: range.endContainer,
        endOffset: range.endOffset,
        text: selectedText,
      });
      setCurrentDiscourseId(discourseId);
      setShowHighlightPopover(true);
    } else {
      setShowHighlightPopover(false);
    }
  };

  // Mobile text selection: keep syncing while the sheet is open so handle
  // adjustments update the preview; freeze only in comment mode.
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(min-width: 1024px)").matches) return;
    if (!user || !user.token) return;

    let timer = null;
    const onSelectionChange = () => {
      if (selectionFrozenRef.current) return;

      if (timer) clearTimeout(timer);
      const delay = showPopoverRef.current ? 120 : 450;
      timer = setTimeout(() => {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) return;

        const entry = Object.entries(contentRefs.current).find(([, el]) => {
          if (!el) return false;
          return el.contains(selection.getRangeAt(0).commonAncestorContainer);
        });
        if (!entry) return;

        const [discourseId, el] = entry;
        const text = getSelectionTextInContainer(el);
        if (!text) return;

        const range = selection.getRangeAt(0);
        setSelectedText(text);
        pinnedSelectedTextRef.current = text;
        setSelectionRange({
          startContainer: range.startContainer,
          startOffset: range.startOffset,
          endContainer: range.endContainer,
          endOffset: range.endOffset,
          text,
        });
        setCurrentDiscourseId(discourseId);
        setShowHighlightPopover(true);
      }, delay);
    };

    document.addEventListener("selectionchange", onSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", onSelectionChange);
      if (timer) clearTimeout(timer);
    };
  }, [user]);

  // Hide popover on scroll (desktop only — on mobile the bottom sheet is
  // dismissed via its backdrop, and scroll fires during touch selection).
  React.useEffect(() => {
    if (typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches) {
      return;
    }
    const handleScroll = () => {
      if (showHighlightPopover) {
        setShowHighlightPopover(false);
        window.getSelection().removeAllRanges();
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [showHighlightPopover]);

  React.useEffect(() => {
    const citations = reply?.citations || [];
    if (!citations.length) return;

    setHighlights((prev) => {
      const next = { ...prev };
      citations.forEach((citation) => {
        const discourseTitle = `${citation.title} of "${citation.collection}"`;
        const saved = getDiscourseByTitle(discourseTitle);
        const savedHighlights = saved?.discourse?.highlights;
        if (Array.isArray(savedHighlights) && savedHighlights.length > 0) {
          next[citation._id] = savedHighlights;
        } else {
          delete next[citation._id];
        }
      });
      return next;
    });
  }, [getDiscourseByTitle, reply]);

  // Handle highlight action
  const handleHighlight = async (passageText) => {
    const text = normalizeSelectionText(passageText) || resolveSelectedText();
    if (!text || !currentDiscourseId || !user) return false;

    const highlightId = Date.now().toString();
    const newHighlight = {
      id: highlightId,
      text,
      comment: null,
      timestamp: new Date().toISOString(),
      range: selectionRange,
    };

    const updatedForDiscourse = [...(highlights[currentDiscourseId] || []), newHighlight];
    setHighlights(prev => ({
      ...prev,
      [currentDiscourseId]: updatedForDiscourse,
    }));

    const citation = citations.find(c => c._id === currentDiscourseId);
    if (citation) {
      await autoSaveDiscourseWithHighlights(citation, updatedForDiscourse);
    }

    window.getSelection().removeAllRanges();
    setShowHighlightPopover(false);
    setSelectedText("");
    pinnedSelectedTextRef.current = "";
    selectionFrozenRef.current = false;
    return true;
  };

  // Handle comment action
  const handleComment = async (commentText, passageText) => {
    const text = normalizeSelectionText(passageText) || resolveSelectedText();
    if (!text || !currentDiscourseId || !user) return false;

    const highlightId = Date.now().toString();
    const newHighlight = {
      id: highlightId,
      text,
      comment: commentText,
      timestamp: new Date().toISOString(),
      range: selectionRange,
    };

    const updatedForDiscourse = [...(highlights[currentDiscourseId] || []), newHighlight];
    setHighlights(prev => ({
      ...prev,
      [currentDiscourseId]: updatedForDiscourse,
    }));

    const citation = citations.find(c => c._id === currentDiscourseId);
    if (citation) {
      await autoSaveDiscourseWithHighlights(citation, updatedForDiscourse);
    }

    window.getSelection().removeAllRanges();
    setShowHighlightPopover(false);
    setSelectedText("");
    pinnedSelectedTextRef.current = "";
    selectionFrozenRef.current = false;
    return true;
  };

  const autoSaveDiscourseWithHighlights = async (citation, highlightsArray) => {
    const discourseTitle = `${citation.title} of "${citation.collection}"`;

    const discourseData = {
      title: discourseTitle,
      content: citation.content,
      source_url: `/blog/${citation._id}`,
      source_citation: `${citationDate(citation)} - ${citation.collection}`,
      highlights: highlightsArray,
    };

    await saveHighlights(discourseData, highlightsArray);
  };

  // The main-screen quote preview intentionally renders as plain text — we do
  // not paint the yellow highlight/comment marks here even if the discourse has
  // saved annotations. (Annotations still show inside the full discourse view.)
  const renderTextWithHighlights = (text) => text;

  const isDiscourseSaved = (discourseTitle) => isDiscourseBookmarked(discourseTitle);

  const citationTitle = (citation) => `${citation.title} of "${citation.collection}"`;

  // Copy a citation's discourse into a study group: the saved record (with all
  // of the user's highlights) when there is one, otherwise just the discourse.
  const addCitationToGroup = (citation, savedRecord) => {
    const saved = savedRecord || getDiscourseByTitle(citationTitle(citation));
    openAddToGroup({
      kind: "discourse",
      label: citation.title,
      payload: discoursePayload({
        savedId: saved?.id,
        articleId: citation._id,
        title: citationTitle(citation),
        collection: citation.collection,
        content: citation.content,
      }),
    });
  };

  const addPassageToGroup = (passage) => {
    const text = normalizeSelectionText(passage) || resolveSelectedText();
    const citation = citations.find((c) => c._id === currentDiscourseId);
    if (!text || !citation) return;
    openAddToGroup({
      kind: "discourse",
      annotationCount: 1,
      label: `“${text.slice(0, 90)}${text.length > 90 ? "…" : ""}”`,
      payload: discoursePayload({
        articleId: citation._id,
        title: citationTitle(citation),
        collection: citation.collection,
        content: citation.content,
        annotations: [{ text, comment: null }],
      }),
    });
  };

  const handleBookmarkClick = async (citation) => {
    if (!user || !user.token) {
      alert('Please log in to save discourses');
      return;
    }

    const discourseTitle = `${citation.title} of "${citation.collection}"`;

    if (isDiscourseBookmarked(discourseTitle)) {
      const savedDiscourse = getDiscourseByTitle(discourseTitle);
      if (savedDiscourse) {
        await onUnsaveDiscourse(savedDiscourse.id);
      }
    } else {
      const discourseData = {
        title: discourseTitle,
        content: citation.content,
        source_url: `/blog/${citation._id}`,
        source_citation: `${citationDate(citation)} - ${citation.collection}`,
      };
      const saved = await onSaveDiscourse(discourseData, question);
      if (saved) {
        notify("Saved to your discourses", {
          action: { label: "Add to group", onClick: () => addCitationToGroup(citation, saved) },
        });
      }
    }
  };


  const handleFeedbackClick = (type, item = null) => {
    setFeedbackType(type);
    setFeedbackItem(item);
    setshowFeedbackModal(true);
  };

  // Per-discourse actions
  const handleCopyQuote = (item) => {
    navigator.clipboard.writeText(item.best_sentence || item.content || "");
    alert("Quote copied to clipboard!");
  };

  const handleCopyDiscourseLink = (item) => {
    navigator.clipboard.writeText(`${window.location.origin}/blog/${item._id}`);
    alert("Discourse link copied to clipboard!");
  };

  const handleFeedback = async (type, reason, additionalComments = '') => {
    try {
      const feedbackData = {
        question,
        answer: feedbackItem
          ? (feedbackItem.best_sentence || feedbackItem.content || "")
          : reply.primaryResponse,
        discourseTitle: feedbackItem?.title || null,
        discourseId: feedbackItem?._id || null,
        discourseSource: feedbackItem?.collection || null,
        feedbackType: type,
        reason,
        additionalComments,
        timestamp: new Date().toISOString(),
        citations: feedbackItem ? [feedbackItem] : (reply.citations || [])
      };
      console.log('Feedback data being sent:', feedbackData);
      await submitFeedback(feedbackData);
    } catch (error) {
      console.error('Error submitting feedback:', error);
    }
  };

  if (loading) {
    return (
      <div className="w-full text-gray-500 text-sm">
        <div className="flex justify-end px-1 sm:px-0">
          <div className="bg-[#f5f5f5] px-5 py-3.5 sm:px-6 sm:py-4 w-full sm:w-auto sm:max-w-[85%] md:max-w-3/4 rounded-2xl">
            <span className="text-[#252525] text-base sm:text-lg leading-relaxed">{question}</span>
          </div>
        </div>
        <div className="mx-auto mt-6">
          {/* Narrate the pipeline stages while the query runs. Detect a quoted
              phrase so the loader can say "looking for your exact phrase", and a
              bare term so it doesn't narrate planning/grading that won't run. */}
          <StagedLotusLoader
            hasExactPhrase={question.includes('"')}
            isKeyword={isBareTerm(question)}
          />
        </div>
      </div>
    );
  }

  if (!reply) {
    return (
      <div className="flex justify-end px-1 sm:px-0">
        <div className="bg-[#f5f5f5] px-5 py-3.5 sm:px-6 sm:py-4 w-full sm:w-auto sm:max-w-[85%] md:max-w-3/4 rounded-2xl">
          <span className="text-[#252525] text-base sm:text-lg leading-relaxed">{question}</span>
        </div>
      </div>
    );
  }

  // `pending` marks phase 1 of a two-phase search: these discourses are real
  // matches but no quote has been verified yet, and the grader typically drops
  // some of them when phase 2 lands. Everything downstream renders them as
  // provisional rather than as answers.
  const { citations = [], pending = false } = reply;
  // Any reply with nothing to read. An explicit refusal is one kind, but a
  // question that matched nothing, fell outside the corpus, or hit a known gap
  // leaves the same empty screen — and in every one of those cases the suggested
  // questions ARE the response, so the follow-up block renders (it is normally
  // gated on having results) and auto-fills rather than hiding behind a button.
  // `pending` is excluded: phase 1 has results, just unverified ones.
  const hasNoAnswer = !pending && citations.length === 0;

  return (
    <div className="w-full mx-2 mb-6 last:mb-0">
      {/* Text Highlight Popover */}
      <TextHighlightPopover
        audience="Only you can see this"
        visible={showHighlightPopover}
        position={popoverPosition}
        selectedTextPreview={selectedText}
        onHighlight={handleHighlight}
        onComment={handleComment}
        onCommentModeChange={handleCommentModeChange}
        onAddToGroup={addPassageToGroup}
        onClose={() => {
          selectionFrozenRef.current = false;
          setShowHighlightPopover(false);
          window.getSelection().removeAllRanges();
        }}
      />

      <div className="flex justify-end px-1 sm:px-0">
        <div className="bg-[#f5f5f5] px-5 py-3.5 sm:px-6 sm:py-4 w-full sm:w-auto sm:max-w-[85%] md:max-w-3/4 rounded-2xl">
          <span className="text-[#252525] text-base sm:text-lg leading-relaxed">
            {question}
          </span>
        </div>
      </div>

      {/* Assistant reply — left-aligned bubble (mobile + desktop) */}
      <div className="flex justify-start mt-4 md:mt-5 px-1 sm:px-0">
        <div className="w-full sm:max-w-[94%] md:max-w-3/4">
          <div className="rounded-2xl rounded-tl-sm bg-[#FEF4EB]/65 border border-orange-100/50 px-5 pt-5 pb-4 md:px-6 md:pt-6 md:pb-5">
            {/* Trace-aware summary of how the question was interpreted; falls
                back to the legacy line when no trace is present (old messages). */}
            <p className="text-base sm:text-lg text-[#252525] leading-relaxed mb-4">
              {buildSummaryLine(reply.trace, citations)}
            </p>

            <div className="flex flex-col divide-y divide-orange-100/70">
              <div>
                {citations.length > 0 ? (
                  citations.map((item, index) => {
                    const discourseTitle = `${item.title} of "${item.collection}"`;
                    const isSaved = isDiscourseSaved(discourseTitle);

                    return (
                      <div
                        key={index}
                        className="text-[#252525] pt-6 pb-3 first:pt-0 border-b border-orange-200/70 last:border-b-0"
                      >
                        <div
                          role="link"
                          tabIndex={0}
                          onClick={() => {
                            const selected = window.getSelection()?.toString().trim();
                            if (selected) return;
                            navigate(`/blog/${item._id}`, {
                              state: {
                                citations,
                                questionContext: question,
                                // Only a keyword-ROUTED search highlights every
                                // occurrence on the blog page. `trace.keyword` is
                                // also set when the route fell back to semantic,
                                // so gate on `route`, not on the field's presence.
                                keywordTerm:
                                  reply?.trace?.route === "keyword"
                                    ? reply.trace.keyword?.term || null
                                    : null,
                              },
                            });
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              navigate(`/blog/${item._id}`, {
                                state: {
                                citations,
                                questionContext: question,
                                // Only a keyword-ROUTED search highlights every
                                // occurrence on the blog page. `trace.keyword` is
                                // also set when the route fell back to semantic,
                                // so gate on `route`, not on the field's presence.
                                keywordTerm:
                                  reply?.trace?.route === "keyword"
                                    ? reply.trace.keyword?.term || null
                                    : null,
                              },
                              });
                            }
                          }}
                          className="group block pb-2 cursor-pointer rounded-lg hover:bg-orange-50/40 transition-colors active:bg-orange-50/30 md:px-2 md:-mx-2"
                        >
                          <p className="text-lg sm:text-xl leading-snug">
                            <span className="font-normal text-primary">{index + 1}.</span>{" "}
                            <span className="font-bold text-primary decoration-1 underline-offset-4 group-hover:underline">{item.title}</span>
                          </p>
                          <p className="text-base sm:text-lg text-gray-700 mt-0.5">
                            {citationLine(item)}
                          </p>

                          {/* The answering quote, verified by the grader. While a
                              two-phase search is still verifying (`pending`), we
                              show the retrieved passage as a plain excerpt WITHOUT
                              quotation marks and label it — quote marks here would
                              present unchecked text as the answering quote, which
                              is the one thing this pipeline must never do. */}
                          {pending ? (
                            <div className="mt-3 border-l-2 border-gray-300 pl-4">
                              <div className="text-sm text-gray-700 mb-1 flex items-center gap-2">
                                <span className="inline-block w-2 h-2 rounded-full bg-primary/50 animate-pulse" />
                                Checking whether this answers your question…
                              </div>
                              <div
                                className="text-gray-600 text-lg sm:text-xl italic leading-relaxed"
                                style={{ fontFamily: "'EB Garamond', serif" }}
                              >
                                {(item.matched_passage || item.content || "").slice(0, 200)}
                                {(item.matched_passage || item.content || "").length > 200 ? "…" : ""}
                              </div>
                            </div>
                          ) : (
                          <div
                            className="mt-3 border-l-2 border-orange-300 pl-4 text-gray-900 text-lg sm:text-xl italic leading-relaxed"
                            style={{ fontFamily: "'EB Garamond', serif" }}
                          >
                            <span className="text-primary">&ldquo;</span>
                            <span
                              ref={(el) => contentRefs.current[item._id] = el}
                              className="select-text"
                              style={{ WebkitUserSelect: "text", WebkitTouchCallout: "default" }}
                              onMouseUp={() => handleTextSelection(item._id)}
                              dangerouslySetInnerHTML={{
                                __html: renderTextWithHighlights(
                                  item.best_sentence ||
                                    (item.content && item.content.length > 200
                                      ? item.content.slice(0, 200) + "..."
                                      : item.content) ||
                                    "",
                                  item._id
                                )
                              }}
                            />
                            <span className="text-primary">&rdquo;</span>
                          </div>
                          )}
                        </div>

                        <div className="flex justify-end -mr-1 sm:mr-0">
                          {/* Per-discourse actions — horizontal, 44px touch targets */}
                          <div className="flex items-center gap-1 sm:gap-2 text-primary shrink-0">
                            {user && user.token && (
                              <button
                                type="button"
                                onClick={() => handleBookmarkClick(item)}
                                title={isSaved ? "Remove from saved" : "Save discourse"}
                                aria-label={isSaved ? "Remove from saved" : "Save discourse"}
                                className="flex items-center justify-center min-h-[44px] min-w-[44px] hover:scale-110 transition-transform"
                              >
                                {isSaved ? (
                                  <BsBookmarkFill size={20} className="text-primary" />
                                ) : (
                                  <BsBookmark size={20} className="text-primary" />
                                )}
                              </button>
                            )}
                            {user && user.token && (
                              <button
                                type="button"
                                onClick={() => addCitationToGroup(item)}
                                title="Add to study group"
                                aria-label="Add to a study group"
                                className="flex items-center justify-center min-h-[44px] min-w-[44px] hover:scale-110 transition-transform"
                              >
                                <MdGroupAdd size={22} className="text-primary" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Copy the quote"
                              aria-label="Copy the quote"
                              className="flex items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer hover:opacity-70 transition-opacity"
                              onClick={() => handleCopyQuote(item)}
                            >
                              <IoCopyOutline size={20} />
                            </button>
                            <button
                              type="button"
                              title="Copy link to this discourse"
                              aria-label="Copy link to this discourse"
                              className="flex items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer hover:opacity-70 transition-opacity"
                              onClick={() => handleCopyDiscourseLink(item)}
                            >
                              <IoLinkOutline size={20} />
                            </button>
                            <button
                              type="button"
                              title="This discourse was helpful"
                              aria-label="This discourse was helpful"
                              className="flex items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer hover:opacity-70 transition-opacity"
                              onClick={() => handleFeedbackClick('up', item)}
                            >
                              <IoThumbsUpOutline size={20} />
                            </button>
                            <button
                              type="button"
                              title="This discourse was not helpful"
                              aria-label="This discourse was not helpful"
                              className="flex items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer hover:opacity-70 transition-opacity"
                              onClick={() => handleFeedbackClick('down', item)}
                            >
                              <IoThumbsDownOutline size={20} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : reply.trace ? (
                  // Empty result WITH a trace → show the refinement guidance
                  // callout (derived from the pipeline's reason codes).
                  <SearchGuidance trace={reply.trace} />
                ) : (
                  <p>
                    No citations found. This is usually because the search engine
                    needs more context — try asking your question again in a
                    slightly different way.
                  </p>
                )}
              </div>
            </div>
          {/* Weak-but-nonempty results → a quiet one-line refinement tip under the
              cards (SearchGuidance renders nothing when the result was strong). */}
          {reply?.citations?.length > 0 && <SearchGuidance trace={reply.trace} />}
          {/* Export only verified results — pending (phase-1) cards carry no
              quotes yet and must never be presented as answers. */}
          {!pending && citations.length > 0 && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => (user?.token ? setShowExport(true) : navigate("/signin"))}
                title={user?.token ? "Create a PowerPoint or Word file from these discourses" : "Sign in to export"}
                className="flex items-center gap-2 rounded-lg border border-orange-200/80 bg-white px-3 py-2 text-base text-gray-800 transition-all hover:border-orange-500 hover:bg-orange-50"
              >
                <IoDocumentTextOutline size={16} className="text-[#BC5B01]" />
                Create slides or a document
              </button>
            </div>
          )}
          {showExport && (
            <ExportDialog
              open={showExport}
              onClose={() => setShowExport(false)}
              sources={sourcesFromCitations(citations)}
              topic={question}
              token={user?.token}
              sourceLabel={`From ${citations.length} discourse${citations.length === 1 ? "" : "s"} for \u201c${question}\u201d`}
            />
          )}
          {(reply?.citations?.length > 0 || hasNoAnswer) && (
            <div className="mt-4 pt-4 border-t border-orange-100/60">
              {followUps && followUps.length > 0 ? (
                <>
                  {/* With no answer on screen these are not follow-ups to
                      anything — they are the questions we CAN answer, so say so
                      rather than letting them read as continuations. */}
                  {hasNoAnswer && (
                    <p className="mb-3 text-sm font-medium text-[#BC5B01]">
                      Try asking instead:
                    </p>
                  )}
                  <FollowUpQuestions
                    questions={followUps}
                    onQuestionClick={onFollowUpClick}
                  />
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onGenerateFollowups()}
                  disabled={followUpsLoading}
                  className="border border-orange-200/80 bg-white rounded-lg hover:border-orange-500 hover:bg-orange-50 px-4 py-2.5 text-sm text-gray-800 transition-all ease-linear cursor-pointer flex items-center gap-2 disabled:opacity-60"
                >
                  {followUpsLoading ? (
                    <>
                      <FaSpinner className="animate-spin text-orange-400" />
                      {hasNoAnswer ? "Finding questions the search engine can answer…" : "Generating…"}
                    </>
                  ) : (
                    hasNoAnswer
                      ? "Suggest questions the search engine can answer"
                      : "Generate Followup Questions"
                  )}
                </button>
              )}
            </div>
          )}
          </div>
        </div>
      </div>
      {showFeedbackModal && createPortal(
          <div
            className="fixed inset-0 flex justify-center items-end sm:items-center bg-black/40 z-[100] p-4 safe-area-pb"
            onClick={() => {
              setshowFeedbackModal(false);
              setFeedbackType(null);
              setFeedbackItem(null);
            }}
          >
            <div onClick={(e) => e.stopPropagation()}>
            <Feedback
              closeModalCallback={() => {
                setshowFeedbackModal(false);
                setFeedbackType(null);
                setFeedbackItem(null);
              }}
              title={feedbackType === 'up' ? "Positive Feedback" : "Negative Feedback"}
              context={
                feedbackItem && (
                  <div className="w-full rounded-lg border border-orange-200 bg-orange-50 p-4 text-left">
                    <p className="text-base font-semibold text-gray-600">
                      Your question
                    </p>
                    <p className="text-lg text-gray-900">
                      &ldquo;{question}&rdquo;
                    </p>
                    <p className="mt-3 text-base font-semibold text-gray-600">
                      Retrieved discourse
                    </p>
                    <p className="text-lg font-bold text-gray-900">
                      {feedbackItem.title}
                    </p>
                    {feedbackItem.collection && (
                      <p className="text-base text-gray-700">
                        {citationLine(feedbackItem)}
                      </p>
                    )}
                    {feedbackItem.best_sentence && (
                      <p className="mt-2 text-lg text-gray-900">
                        &ldquo;{feedbackItem.best_sentence}&rdquo;
                      </p>
                    )}
                  </div>
                )
              }
              options={
                feedbackType === 'up'
                  ? [
                    "Quote answered the question",
                    "Discourse answered the question",
                  ]
                  : [
                    "Quote did not answer the question",
                    "Discourse did not answer the question",
                  ]
              }
              question={
                (feedbackType === 'up'
                  ? "This feedback means that the search engine will use this Discourse and/or quote to answer similar questions in the future. "
                  : "This feedback means that the search engine will avoid using this Discourse and/or quote to answer similar questions in the future. ") +
                "By submitting this feedback, we can help turn Ask Sai Vidya into a library for our community, one that will store the collective wisdom of our devotees and deliver it to new devotees across generations."
              }
              onSubmit={(reason, additionalComments) => handleFeedback(feedbackType, reason, additionalComments)}
            />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
