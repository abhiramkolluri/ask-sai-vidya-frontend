import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Logo from "../logo/Logo";
import { IoMdSearch } from "react-icons/io";
import { FaSpinner } from "react-icons/fa";
import { IoChevronDown, IoChevronUp, IoChatbubbleEllipsesOutline } from "react-icons/io5";
import { BsBookmarkFill, BsTrash, BsBookmarkStarFill } from "react-icons/bs";
import { MdOutlineAutoStories, MdGroups, MdGroupAdd, MdAdd } from "react-icons/md";
import { GoArrowUpRight } from "react-icons/go";
import ChatSection from "../chat/chatSection/ChatSection";
import SavedDiscourseModal from "../savedDiscourse/SavedDiscourseModal";
import { HighlightCard } from "../highlights/HighlightsSidebar";
import { useSavedDiscourses } from "../../contexts/SavedDiscoursesContext";
import { useStudyGroups, discoursePayload } from "../../contexts/StudyGroupsContext";
import CreateGroupDialog from "../groups/CreateGroupDialog";
import { formatCollection } from "../../helpers/formatCollection";

// How many of a discourse's annotations to show inline in the sidebar before
// collapsing the rest behind "+N more". The column is ~380px and a user can
// have many annotated discourses at once, so this stays deliberately small.
const SIDEBAR_ANNOTATION_PREVIEW = 2;

// Same idea for the Saved Discourses list itself: show a few, keep the rest one
// click away so a long library doesn't push Highlights & Notes off the screen.
const SIDEBAR_SAVED_PREVIEW = 3;

// Saved titles are stored as `Title of "Collection"`; split so we can show the
// discourse title above and its source below.
function splitSavedTitle(full) {
  const m = (full || "").match(/^(.*?) of "(.*)"$/);
  return m ? { title: m[1], source: m[2] } : { title: full, source: "" };
}

export default function SideNav({
  threads = [],
  startNewChatCallback = () => { },
  onChatSelect = () => { },
  onDeleteChat = () => { },
  loading = false,
  onClose = () => { },
}) {
  const {
    // Same list as the Saved Discourses tab — includes bookmark saves AND
    // highlight/comment auto-saves (those are stored with bookmarked:false).
    savedDiscourses,
    annotatedDiscourses,
    loadingSaved,
    deleteDiscourseRecord,
    clearAnnotations,
  } = useSavedDiscourses();

  const {
    groups,
    invites,
    isUnread,
    unreadCount,
    respondToInvite,
    openAddToGroup,
    notify,
  } = useStudyGroups();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const openGroupId = searchParams.get("tab") === "groups" ? searchParams.get("group") : null;
  const [groupsOpen, setGroupsOpen] = useState(true);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(null);

  const goToGroup = (groupId) => {
    navigate(groupId ? `/home?tab=groups&group=${groupId}` : "/home?tab=groups");
    onClose();
  };

  const handleInvite = async (invite, accept) => {
    setInviteBusy(invite.id);
    try {
      await respondToInvite(invite.id, accept);
      if (accept) goToGroup(invite.id);
    } catch (e) {
      notify(e.message, { tone: "error" });
    } finally {
      setInviteBusy(null);
    }
  };

  const addSavedToGroup = (saved) =>
    openAddToGroup({
      kind: "discourse",
      label: splitSavedTitle(saved.discourse.title).title,
      payload: discoursePayload({ savedId: saved.id }),
    });

  const addHighlightToGroup = (saved, highlight) =>
    openAddToGroup({
      kind: "discourse",
      annotationCount: 1,
      label: `“${(highlight.text || "").slice(0, 90)}${(highlight.text || "").length > 90 ? "…" : ""}”`,
      payload: discoursePayload({
        title: saved.discourse.title,
        collection: splitSavedTitle(saved.discourse.title).source,
        content: saved.discourse.content,
        link: saved.discourse.source_url,
        annotations: [{ text: highlight.text, comment: highlight.comment || null }],
      }),
    });

  const addThreadToGroup = (thread) =>
    openAddToGroup({ kind: "thread", label: thread.title, threadId: thread.id });

  const [sectionData, setSectionData] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [chatHistoryOpen, setChatHistoryOpen] = useState(false);
  const [savedDiscoursesOpen, setSavedDiscoursesOpen] = useState(false);
  // Whether the Saved Discourses list is showing everything or just the first
  // SIDEBAR_SAVED_PREVIEW. Separate from savedDiscoursesOpen, which is the
  // accordion itself.
  const [savedShowAll, setSavedShowAll] = useState(false);
  const [annotationsOpen, setAnnotationsOpen] = useState(false);
  // Same for the annotated-discourse list. Note this caps how many DISCOURSES
  // are listed; SIDEBAR_ANNOTATION_PREVIEW separately caps how many annotations
  // each one previews.
  const [annotationsShowAll, setAnnotationsShowAll] = useState(false);
  const [selectedSavedDiscourse, setSelectedSavedDiscourse] = useState(null);
  const [selectedAnnotatedDiscourse, setSelectedAnnotatedDiscourse] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [selectedDiscourse, setSelectedDiscourse] = useState(null);
  const [discourseToDelete, setDiscourseToDelete] = useState(null); // For delete confirmation modal

  useEffect(() => {
    const groupedThreads = threads.reduce((acc, thread) => {
      const date = new Date(thread.timestamp);
      const key = `${date.getMonth() + 1}-${date.getFullYear()}`;

      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(thread);

      return acc;
    }, {});

    for (const key in groupedThreads) {
      groupedThreads[key].sort(
        (a, b) => new Date(b.timestamp) - new Date(a.timestamp),
      );
    }

    const sortedSectionData = Object.keys(groupedThreads)
      .sort((a, b) => {
        const [aMonth, aYear] = a.split("-");
        const [bMonth, bYear] = b.split("-");
        const aDate = new Date(aYear, aMonth - 1);
        const bDate = new Date(bYear, bMonth - 1);
        return bDate - aDate;
      })
      .reduce((acc, key) => {
        acc[key] = groupedThreads[key];
        return acc;
      }, {});

    setSectionData(sortedSectionData);
  }, [threads]);

  const filteredThreads = (threadList) => {
    if (!searchQuery) return threadList;
    return threadList.filter((thread) =>
      thread.title.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  };

  const confirmPendingAction = async () => {
    if (!pendingAction) return;

    if (pendingAction.type === "bookmark") {
      // Match BrowseTab trash: remove the library record entirely so the
      // sidebar and Saved tab stay in sync (highlight-only saves aren't
      // "bookmarked", so a bookmark-flag toggle would leave them listed).
      await deleteDiscourseRecord(pendingAction.id);
      if (selectedSavedDiscourse?.id === pendingAction.id) {
        setSelectedSavedDiscourse(null);
      }
    } else if (pendingAction.type === "annotations") {
      await clearAnnotations(pendingAction.id);
      if (selectedAnnotatedDiscourse?.id === pendingAction.id) {
        setSelectedAnnotatedDiscourse(null);
      }
    }

    setPendingAction(null);
  };

  const handleChatSelect = (threadId) => {
    onChatSelect(threadId);
    onClose();
  };

  const handleStartNewChat = () => {
    startNewChatCallback();
    onClose();
  };

  return (
    <div className="w-full flex flex-col gap-4 p-4 sm:p-5 text-[15px] h-full min-h-0 z-50 bg-[#FFFBF8]">
      <div className="mb-0.5">
        <Logo />
      </div>

      <div className="w-full rounded-full border border-orange-200/60 bg-white/90 backdrop-blur-sm flex items-center gap-2.5 pl-3.5 pr-3.5 py-0.5 shadow-[0_1px_3px_rgba(188,91,1,0.06)] focus-within:border-primary/45 focus-within:ring-2 focus-within:ring-primary/10 focus-within:bg-white transition-all">
        <IoMdSearch size={19} className="text-primary shrink-0" />
        <input
          type="text"
          placeholder="Find past questions and saved discourses"
          className="w-full py-2.5 outline-none bg-transparent text-[15px] text-gray-800 placeholder:text-gray-400"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="mt-1 flex flex-col gap-0.5 flex-grow overflow-y-scroll no-scrollbar">
        {/* Study Groups Accordion */}
        <div className="border-b border-orange-100/70 pb-1">
          <button
            onClick={() => setGroupsOpen(!groupsOpen)}
            className="w-full flex items-center justify-between py-3 px-2 hover:bg-orange-50/70 rounded-xl transition-colors"
          >
            <span className="font-semibold text-[15px] text-gray-800 flex items-center gap-2.5">
              <span className="relative inline-flex items-center justify-center w-7 h-7 rounded-lg bg-orange-50 text-primary">
                <MdGroups size={17} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-[#FFFBF8]" aria-label="New study group activity" />
                )}
              </span>
              Study Groups
              <span className="text-[13px] font-medium text-gray-400 tabular-nums">
                {groups.length}
              </span>
            </span>
            {groupsOpen ? (
              <IoChevronUp size={18} className="text-gray-400" />
            ) : (
              <IoChevronDown size={18} className="text-gray-400" />
            )}
          </button>

          {groupsOpen && (
            <div className="py-2 flex flex-col gap-1.5">
              {invites.map((inv) => (
                <div key={inv.id} className="p-3 rounded-xl border border-orange-200 bg-orange-50/70">
                  <p className="text-[13px] text-gray-600">
                    {inv.invited_by_name ? `${inv.invited_by_name} invited you to` : "You're invited to"}
                  </p>
                  <p className="font-semibold text-gray-900 text-[15px] truncate">{inv.name}</p>
                  <div className="flex gap-2 mt-2">
                    <button
                      type="button"
                      disabled={inviteBusy === inv.id}
                      onClick={() => handleInvite(inv, true)}
                      className="px-3 py-1.5 text-[13px] font-semibold text-white bg-primary rounded-lg hover:bg-orange-600 disabled:opacity-50"
                    >
                      Join
                    </button>
                    <button
                      type="button"
                      disabled={inviteBusy === inv.id}
                      onClick={() => handleInvite(inv, false)}
                      className="px-3 py-1.5 text-[13px] font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
              {groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => goToGroup(g.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center gap-2.5 ${
                    openGroupId === g.id
                      ? "border-orange-300 bg-orange-50"
                      : "border-transparent hover:bg-orange-50/70 hover:border-orange-200/50"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-gray-900 text-[15px] truncate">{g.name}</span>
                    {g.description && (
                      <span className="block text-[13px] text-gray-500 truncate">{g.description}</span>
                    )}
                  </span>
                  {isUnread(g) && (
                    <span className="h-2 w-2 rounded-full bg-primary shrink-0" aria-label="New activity" />
                  )}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCreateGroupOpen(true)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-dashed border-orange-300 text-[14px] font-medium text-primary hover:bg-orange-50"
              >
                <MdAdd size={17} />
                Create Study Group
              </button>
              {groups.length > 0 && (
                <button
                  type="button"
                  onClick={() => goToGroup(null)}
                  className="self-start px-3 py-1 text-[13px] font-medium text-orange-500 hover:text-orange-600"
                >
                  All study groups
                </button>
              )}
            </div>
          )}
        </div>

        {/* Chat History Accordion */}
        <div className="border-b border-orange-100/70 pb-1">
          <button
            onClick={() => setChatHistoryOpen(!chatHistoryOpen)}
            className="w-full flex items-center justify-between py-3 px-2 hover:bg-orange-50/70 rounded-xl transition-colors"
          >
            <span className="font-semibold text-[15px] text-gray-800 flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-orange-50 text-primary">
                <IoChatbubbleEllipsesOutline size={16} />
              </span>
              Question History
              <span className="text-[13px] font-medium text-gray-400 tabular-nums">
                {threads.length}
              </span>
            </span>
            {chatHistoryOpen ? (
              <IoChevronUp size={18} className="text-gray-400" />
            ) : (
              <IoChevronDown size={18} className="text-gray-400" />
            )}
          </button>

          {chatHistoryOpen && (
            <div className="py-2">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <FaSpinner className="animate-spin text-orange-400" size={22} />
                  <span className="ml-2 text-gray-600 text-[15px]">Loading chats...</span>
                </div>
              ) : Object.keys(sectionData).length > 0 ? (
                Object.keys(sectionData).map((key) => (
                  <ChatSection
                    key={key}
                    monthYear={key}
                    threads={filteredThreads(sectionData[key])}
                    onChatSelect={handleChatSelect}
                    onDeleteChat={onDeleteChat}
                    onAddToGroup={addThreadToGroup}
                  />
                ))
              ) : (
                <div className="flex items-center justify-center py-8 text-gray-500 text-[15px]">
                  <span>No chats yet</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Saved Discourses Accordion */}
        <div className="border-b border-orange-100/70 pb-1">
          <button
            onClick={() => setSavedDiscoursesOpen(!savedDiscoursesOpen)}
            className="w-full flex items-center justify-between py-3 px-2 hover:bg-orange-50/70 rounded-xl transition-colors"
          >
            <span className="font-semibold text-[15px] text-gray-800 flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-orange-50 text-primary">
                <BsBookmarkStarFill size={15} />
              </span>
              Saved Discourses
              <span className="text-[13px] font-medium text-gray-400 tabular-nums">
                {savedDiscourses.length}
              </span>
            </span>
            {savedDiscoursesOpen ? (
              <IoChevronUp size={18} className="text-gray-400" />
            ) : (
              <IoChevronDown size={18} className="text-gray-400" />
            )}
          </button>

          {savedDiscoursesOpen && (
            <div className="py-2">
              {loadingSaved ? (
                <div className="flex items-center justify-center py-8">
                  <FaSpinner className="animate-spin text-orange-400" size={24} />
                  <span className="ml-2 text-gray-600 text-[15px]">Loading...</span>
                </div>
              ) : savedDiscourses.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {(savedShowAll
                    ? savedDiscourses
                    : savedDiscourses.slice(0, SIDEBAR_SAVED_PREVIEW)
                  ).map((saved) => (
                    <div
                      key={saved.id}
                      className="p-3 hover:bg-orange-50/70 rounded-xl cursor-pointer border border-transparent hover:border-orange-200/50 transition-all group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className="flex-1 min-w-0"
                          onClick={() => setSelectedSavedDiscourse(saved)}
                        >
                          <p className="font-semibold text-gray-900 text-[15px] truncate flex items-center gap-2">
                            {splitSavedTitle(saved.discourse.title).title}
                            {saved.discourse.highlights && saved.discourse.highlights.length > 0 && (
                              <span className="inline-flex items-center justify-center bg-yellow-100 text-yellow-800 text-[12px] font-semibold px-2 py-0.5 rounded-full">
                                {saved.discourse.highlights.length} ✨
                              </span>
                            )}
                          </p>
                          {splitSavedTitle(saved.discourse.title).source && (
                            <p className="text-[13px] text-gray-500 truncate mt-0.5">
                              {formatCollection(splitSavedTitle(saved.discourse.title).source)}
                            </p>
                          )}
                          {saved.question_context?.trim() && (
                            <p className="text-[13px] text-gray-600 mt-1.5 truncate">
                              From: "{saved.question_context}"
                            </p>
                          )}
                          <p className="text-[12px] text-gray-400 mt-1">
                            {new Date(saved.saved_at).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addSavedToGroup(saved);
                          }}
                          className="sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity p-1.5 hover:bg-orange-100 rounded-lg"
                          title="Add to study group"
                          aria-label="Add to a study group"
                        >
                          <MdGroupAdd size={16} className="text-primary" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingAction({ type: "bookmark", id: saved.id });
                          }}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 hover:bg-red-50 rounded-lg"
                          title="Remove bookmark"
                        >
                          <BsTrash size={14} className="text-red-500" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {savedDiscourses.length > SIDEBAR_SAVED_PREVIEW && (
                    <button
                      type="button"
                      onClick={() => setSavedShowAll((v) => !v)}
                      className="self-start px-3 py-1.5 text-[13px] font-medium text-orange-500 hover:text-orange-600"
                    >
                      {savedShowAll
                        ? "Show less"
                        : `+${savedDiscourses.length - SIDEBAR_SAVED_PREVIEW} more`}
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-gray-500 text-center px-3">
                  <div className="w-11 h-11 rounded-2xl bg-orange-50 flex items-center justify-center mb-3">
                    <BsBookmarkFill size={20} className="text-primary/50" />
                  </div>
                  <span className="text-[15px] text-gray-600">No saved discourses yet</span>
                  <span className="text-[13px] mt-1 text-gray-400 leading-snug">
                    Click the bookmark icon on any discourse to save it
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Annotations Accordion */}
        <div className="border-b border-orange-100/70 pb-1">
          <button
            onClick={() => setAnnotationsOpen(!annotationsOpen)}
            className="w-full flex items-center justify-between py-3 px-2 hover:bg-orange-50/70 rounded-xl transition-colors"
          >
            <span className="font-semibold text-[15px] text-gray-800 flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-orange-50 text-primary">
                <MdOutlineAutoStories size={16} />
              </span>
              Highlights & Notes
              <span className="text-[13px] font-medium text-gray-400 tabular-nums">
                {annotatedDiscourses.length}
              </span>
            </span>
            {annotationsOpen ? (
              <IoChevronUp size={18} className="text-gray-400" />
            ) : (
              <IoChevronDown size={18} className="text-gray-400" />
            )}
          </button>

          {annotationsOpen && (
            <div className="py-2">
              {loadingSaved ? (
                <div className="flex items-center justify-center py-8">
                  <FaSpinner className="animate-spin text-orange-400" size={24} />
                  <span className="ml-2 text-gray-500 text-[15px]">Loading...</span>
                </div>
              ) : annotatedDiscourses.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {(annotationsShowAll
                    ? annotatedDiscourses
                    : annotatedDiscourses.slice(0, SIDEBAR_SAVED_PREVIEW)
                  ).map((item) => (
                    <div
                      key={item.id}
                      className="p-3 hover:bg-orange-50/70 rounded-xl cursor-pointer border border-transparent hover:border-orange-200/50 transition-all group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          {/* Same treatment as the Saved Discourses list above:
                              the stored title is the composite
                              `Title of "Collection"`, and the collection half is
                              raw corpus data ("SSS, Vol 14Disc. 57"). Split it
                              and run the source through formatCollection, or the
                              user sees the database string verbatim. */}
                          <p className="font-medium text-gray-800 text-[15px] truncate">
                            {splitSavedTitle(item.discourse.title).title}
                          </p>
                          {splitSavedTitle(item.discourse.title).source && (
                            <p className="text-[13px] text-gray-500 truncate mt-0.5">
                              {formatCollection(splitSavedTitle(item.discourse.title).source)}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mt-2">
                            {item.discourse.source_url && (
                              <Link
                                to={item.discourse.source_url}
                                onClick={onClose}
                                className="inline-flex items-center gap-1 text-[13px] font-medium text-orange-500 hover:text-orange-600"
                              >
                                Open discourse
                                <GoArrowUpRight size={13} />
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedAnnotatedDiscourse(item)}
                              className="text-[13px] font-medium text-gray-500 hover:text-gray-700"
                            >
                              Quick view
                            </button>
                          </div>

                          {/* The annotations themselves. Listing only titles here
                              read as "my highlights aren't showing" — they were
                              a Quick view click away. Preview the first few in
                              STORED order (not filtered by type, so a recent
                              comment can't silently drop out of view) and hand
                              the overflow to the same modal the button opens. */}
                          {(() => {
                            const all = item.discourse.highlights || [];
                            const shown = all.slice(0, SIDEBAR_ANNOTATION_PREVIEW);
                            const rest = all.length - shown.length;
                            return (
                              <div className="mt-2.5 space-y-2">
                                {shown.map((h) => (
                                  <HighlightCard
                                    key={h.id}
                                    highlight={h}
                                    readOnly
                                    onAddToGroup={() => addHighlightToGroup(item, h)}
                                  />
                                ))}
                                {rest > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedAnnotatedDiscourse(item)}
                                    className="text-[13px] font-medium text-orange-500 hover:text-orange-600"
                                  >
                                    +{rest} more
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                        <button
                          onClick={() => setPendingAction({ type: "annotations", id: item.id })}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 hover:bg-red-50 rounded-lg"
                          title="Remove all annotations"
                        >
                          <BsTrash size={14} className="text-red-500" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {annotatedDiscourses.length > SIDEBAR_SAVED_PREVIEW && (
                    <button
                      type="button"
                      onClick={() => setAnnotationsShowAll((v) => !v)}
                      className="self-start px-3 py-1.5 text-[13px] font-medium text-orange-500 hover:text-orange-600"
                    >
                      {annotationsShowAll
                        ? "Show less"
                        : `+${annotatedDiscourses.length - SIDEBAR_SAVED_PREVIEW} more`}
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-gray-500 text-center px-3">
                  <div className="w-11 h-11 rounded-2xl bg-orange-50 flex items-center justify-center mb-3">
                    <MdOutlineAutoStories size={20} className="text-orange-300" />
                  </div>
                  <span className="text-[15px] text-gray-600">No highlights or comments yet</span>
                  <span className="text-[13px] mt-1 text-gray-400 leading-snug">
                    Select text in a discourse to annotate it
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="pt-3 border-t border-orange-100/70">
        <button
          type="button"
          onClick={handleStartNewChat}
          className="w-full rounded-full bg-primary text-white flex items-center justify-center py-3.5 px-4 text-[15px] font-semibold shadow-[0_4px_14px_rgba(188,91,1,0.22)] hover:bg-orange-600 hover:shadow-[0_6px_18px_rgba(188,91,1,0.28)] active:scale-[0.98] transition-all"
        >
          Ask a new question
        </button>
      </div>

      <CreateGroupDialog
        open={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onCreated={(group) => {
          notify(`Created "${group.name}". Invite people from the group page.`);
          goToGroup(group.id);
        }}
      />

      <SavedDiscourseModal
        discourse={selectedSavedDiscourse}
        variant="saved"
        onClose={() => setSelectedSavedDiscourse(null)}
        onRemove={(id) => setPendingAction({ type: "bookmark", id })}
      />

      <SavedDiscourseModal
        discourse={selectedAnnotatedDiscourse}
        variant="annotations"
        onClose={() => setSelectedAnnotatedDiscourse(null)}
        onRemove={(id) => setPendingAction({ type: "annotations", id })}
      />

      {pendingAction && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-[60] p-4"
          onClick={() => setPendingAction(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full animate-fadeIn border border-orange-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-orange-100 bg-gradient-to-r from-orange-50 to-white">
              <h3 className="text-base font-semibold text-gray-800">
                {pendingAction.type === "bookmark"
                  ? "Remove from Saved?"
                  : "Remove All Annotations?"}
              </h3>
            </div>
            <div className="p-6">
              <p className="text-[13px] text-gray-600 leading-relaxed mb-6">
                {pendingAction.type === "bookmark"
                  ? "This removes this discourse from your saved library, including any highlights and comments."
                  : "This removes all highlights and comments for this discourse. The bookmark will be kept if you saved it."}
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setPendingAction(null)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmPendingAction}
                  className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-lg hover:bg-red-100 transition-colors"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
