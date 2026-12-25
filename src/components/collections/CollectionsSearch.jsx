import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaSpinner } from "react-icons/fa";
import { IoSearch, IoClose } from "react-icons/io5";
import { useDiscourseSearchIndex } from "./useCollections";
// norm/skeleton/matchScore moved to helpers/searchMatch so the
// within-collection search in CollectionDetail matches identically.
import { skeleton, matchScore } from "../../helpers/searchMatch";
import { citationLine } from "../../helpers/citationLine";
import { TopicChip } from "./TopicsSection";

const MAX_DISCOURSE_RESULTS = 30;
const MAX_TOPIC_RESULTS = 8;

export default function CollectionsSearch({
  sections,
  volumes = [],
  topics = [],
  onOpenCollection,
  onSearchingChange,
}) {
  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const searching = trimmed.length > 0;

  // Let the parent hide the section grid while results are showing.
  useEffect(() => {
    if (onSearchingChange) onSearchingChange(searching);
  }, [searching, onSearchingChange]);

  const { data: indexData, isLoading } = useDiscourseSearchIndex(searching);

  const allCollections = useMemo(
    () => [...volumes, ...Object.values(sections || {}).flat()],
    [sections, volumes]
  );

  const results = useMemo(() => {
    if (!searching) return { collections: [], topics: [], discourses: [] };
    const qSkel = skeleton(trimmed);

    const collections = allCollections
      .map((entry) => ({ entry, score: matchScore(entry.title, trimmed, qSkel) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.entry);

    // By spelling only: the loose match suits long titles, not single words.
    const matchedTopics = topics
      .map((topic) => ({ topic, score: matchScore(topic.name, trimmed, "") }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_TOPIC_RESULTS)
      .map((r) => r.topic);

    const discourses = (indexData?.chapters || [])
      .map((row) => ({
        row,
        score: Math.max(
          matchScore(row.title, trimmed, qSkel),
          // Also match on the collection label so "summer 1976" style
          // queries surface discourses, not just the collection card.
          matchScore(citationLine(row).replace(/\u00a0/g, " "), trimmed, qSkel) - 0.5
        ),
      }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_DISCOURSE_RESULTS)
      .map((r) => r.row);

    return { collections, topics: matchedTopics, discourses };
  }, [searching, trimmed, allCollections, topics, indexData]);

  const readerLink = (row) => {
    const params = new URLSearchParams({ book: row.book });
    if (row.volume) params.set("volume", row.volume);
    else if (row.year) params.set("year", row.year);
    return `/blog/${row.id}?${params.toString()}`;
  };

  return (
    <div className="mx-auto mb-8 w-full max-w-2xl">
      <div className="relative">
        <IoSearch
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search titles, collections and topics…"
          aria-label="Search titles, collections and topics"
          className="w-full rounded-lg border border-gray-200 bg-white py-3 pl-11 pr-10 text-base text-gray-800 shadow-sm outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
        />
        {searching && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 transition-colors hover:text-[#BC5B01]"
            title="Clear search"
          >
            <IoClose size={18} />
          </button>
        )}
      </div>

      {searching && (
        <div className="mt-3 rounded-lg border border-gray-100 bg-white p-4 shadow-sm">
          {results.topics.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-base font-semibold text-gray-700">Topics</p>
              <div className="flex flex-wrap gap-2 px-3">
                {results.topics.map((topic) => (
                  <TopicChip key={topic.name} topic={topic} onOpen={onOpenCollection} />
                ))}
              </div>
            </div>
          )}
          {results.collections.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-base font-semibold text-gray-700">
                Collections
              </p>
              <div className="flex flex-col gap-1">
                {results.collections.map((entry) => (
                  <button
                    key={entry.key}
                    onClick={() => onOpenCollection(entry)}
                    className="flex items-baseline justify-between gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-orange-50"
                  >
                    <span className="text-lg font-semibold leading-snug text-gray-900">
                      {entry.title}
                    </span>
                    <span className="shrink-0 text-base text-primary">
                      {entry.count} discourses
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mb-2 text-base font-semibold text-gray-700">
            Discourses
          </p>
          {isLoading && (
            <div className="flex items-center gap-2 px-3 py-2 text-base text-gray-700">
              <FaSpinner className="animate-spin text-orange-400" size={14} />
              Loading discourse titles…
            </div>
          )}
          {!isLoading && results.discourses.length === 0 && (
            <p className="px-3 py-2 text-base text-gray-700">
              {results.collections.length === 0 && results.topics.length === 0
                ? "No matches by title or topic. To search what the discourses say, ask in the Questions tab."
                : "No individual discourses match."}
            </p>
          )}
          <div className="flex flex-col gap-1">
            {results.discourses.map((row) => (
              <Link
                key={row.id}
                to={readerLink(row)}
                className="flex flex-col rounded-md px-3 py-2 transition-colors hover:bg-orange-50"
              >
                <span className="text-lg font-semibold leading-snug text-gray-900">{row.title}</span>
                <span className="text-base text-gray-700">{citationLine(row)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
