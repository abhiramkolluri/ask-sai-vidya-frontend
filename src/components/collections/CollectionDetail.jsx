import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaSpinner } from "react-icons/fa";
import { IoArrowBack, IoChevronBack, IoChevronForward, IoSearch, IoClose } from "react-icons/io5";
import { getCollectionDescription } from "../../constants/collectionDescriptions";
import { useCollectionChapters, useScopedCollectionSearch } from "./useCollections";
import { skeleton, matchScore } from "../../helpers/searchMatch";
import { collectionLabel, yearRange } from "../../helpers/collectionLabel";
import { citationLine } from "../../helpers/citationLine";

// Debounce before the full-text request fires. Title matches are filtered from
// already-loaded data and render on every keystroke regardless, so the box
// stays responsive while this waits.
const SEARCH_DEBOUNCE_MS = 300;

const SSS = "Sathya Sai Speaks";

// The corpus has some discourses from two sources, which share a number and a
// date. (Volume 32 numbers its two halves alike, but those dates differ.)
const isSameDiscourse = (a, b) =>
  a && a.chapter_index != null && a.chapter_index === b.chapter_index && (!a.date || !b.date || a.date === b.date);

// `showVolume` is for lists that mix volumes, where a number alone says nothing.
function ChapterRow({ chapter, previous, readerQS, quote, showVolume, numbered, fullCitation }) {
  const repeat = !showVolume && isSameDiscourse(previous, chapter);
  const number = chapter.chapter_index != null ? chapter.chapter_index + 1 : null;
  const position =
    showVolume && chapter.volume
      ? [`Volume ${chapter.volume}`, number && `Discourse ${number}`].filter(Boolean).join(", ")
      : null;
  const meta = fullCitation ? citationLine(chapter) : [position, chapter.date, chapter.location, chapter.occasion].filter(Boolean).join(" · ");
  return (
    <li className={repeat ? "" : "border-t border-orange-100 first:border-t-0"}>
      <Link
        to={`/blog/${chapter.id}?${readerQS}`}
        className="group flex items-baseline gap-3 px-3 py-3 transition-colors hover:bg-orange-50 sm:gap-4 sm:px-5"
      >
        {numbered && (
          <span className="w-8 shrink-0 text-right text-lg tabular-nums text-primary">
            {repeat ? <span className="sr-only">{number}, another version</span> : number}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-[19px] font-semibold leading-snug text-gray-900 group-hover:text-primary">
            {chapter.title}
          </span>
          {meta && <span className="mt-0.5 block text-base text-gray-700">{meta}</span>}
          {/* Only body matches carry a quote. A title match shows none, so it
              doesn't read as though its excerpt failed to load. */}
          {/* No `block` here: line-clamp needs display:-webkit-box. */}
          {quote && <span className="mt-1 line-clamp-3 text-[17px] italic text-gray-800">&ldquo;{quote}&rdquo;</span>}
        </span>
      </Link>
    </li>
  );
}

function ChapterList({ children }) {
  return <ul className="overflow-hidden rounded-xl border border-orange-200/70 bg-white">{children}</ul>;
}

// Previous and next volume, in place of going back to the list for each one.
function VolumeLinks({ volumes, volume, onOpen }) {
  const at = volumes.findIndex((v) => String(v.volume) === volume);
  if (at === -1) return null;
  const link = (entry, label, before) =>
    entry ? (
      <button
        type="button"
        onClick={() => onOpen(entry)}
        className="inline-flex items-center gap-1 rounded-md px-2 py-2 text-base font-semibold text-primary hover:bg-orange-50"
      >
        {before && <IoChevronBack size={16} aria-hidden="true" />}
        {label}
        {!before && <IoChevronForward size={16} aria-hidden="true" />}
      </button>
    ) : null;
  const previous = volumes[at - 1];
  const next = volumes[at + 1];
  return (
    <div className="flex gap-2">
      {link(previous, `Volume ${previous?.volume}`, true)}
      {link(next, `Volume ${next?.volume}`, false)}
    </div>
  );
}

export default function CollectionDetail({ book, topic, volume, year, undated, volumes = [], onOpen, onBack }) {
  const { data, isLoading, isError } = useCollectionChapters(
    book,
    volume,
    year,
    undated,
    topic
  );
  const label = collectionLabel({ book, topic, volume, year, undated });
  // A volume's years say more here than the series description again.
  const inVolume = book === SSS && Boolean(volume);
  const showVolume = Boolean(topic) || (book === SSS && !volume);
  // Unnumbered collections get no empty number column.
  const numbered = !showVolume && Boolean(data?.chapters?.some((c) => c.chapter_index != null));
  const years = inVolume ? yearRange(volumes.find((v) => String(v.volume) === volume) || {}) : "";
  const description = inVolume || topic ? "" : getCollectionDescription({ book });

  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const trimmed = query.trim();
  const searching = trimmed.length > 0;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(trimmed), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [trimmed]);

  // Reset when switching collections, or the previous collection's query would
  // be applied to the new one.
  useEffect(() => {
    setQuery("");
    setDebounced("");
  }, [book, topic, volume, year, undated]);

  const scoped = useScopedCollectionSearch(debounced, { book, topic, volume, year });

  // Title matches come from data already in memory, so they appear on the very
  // first keystroke — before the full-text request has even been sent.
  const titleMatches = useMemo(() => {
    if (!searching || !data?.chapters) return [];
    const qs = skeleton(trimmed);
    return data.chapters
      .map((c) => ({ chapter: c, score: matchScore(c.title, trimmed, qs) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.chapter);
  }, [searching, data, trimmed]);

  // Body matches, deduped against the title group: a chapter that matched both
  // is shown once, in the title group, without a quote.
  const bodyMatches = useMemo(() => {
    if (!searching) return [];
    const seen = new Set(titleMatches.map((c) => c.id));
    // /search results carry no chapter_index, so recover it from the chapter
    // list we already hold — otherwise body matches render a bullet while title
    // matches render a number, in the same list.
    const byId = new Map((data?.chapters || []).map((c) => [c.id, c]));
    return (scoped.data?.results || [])
      .filter((r) => !seen.has(r._id) && byId.has(r._id))
      .map((r) => {
        const known = byId.get(r._id);
        return {
          chapter: {
            id: r._id,
            title: known.title,
            book: known.book,
            collection: known.collection,
            volume: known.volume,
            chapter_index: known.chapter_index,
            date: known.date,
            occasion: known.occasion,
            location: known.location,
          },
          quote: r.best_sentence || r.matched_passage || "",
        };
      });
  }, [searching, scoped.data, titleMatches, data]);

  const resultCount = titleMatches.length + bodyMatches.length;

  // Carried into the reader so Blog.jsx can render prev/next chapter
  // navigation and survive refresh (query params, not router state).
  const readerParams = new URLSearchParams(topic ? { topic } : { book });
  if (volume) readerParams.set("volume", volume);
  if (year) readerParams.set("year", year);
  if (undated) readerParams.set("undated", "1");
  const readerQS = readerParams.toString();

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="-ml-2 inline-flex items-center gap-2 rounded-md px-2 py-2 text-base font-semibold text-primary transition-colors hover:bg-orange-50"
        >
          <IoArrowBack size={18} aria-hidden="true" />
          All Collections
        </button>
        {inVolume && <VolumeLinks volumes={volumes} volume={volume} onOpen={onOpen} />}
      </div>

      <div className="mb-6">
        {topic && <p className="text-base font-semibold text-primary">Topic</p>}
        <h1 className="text-[30px] font-bold leading-tight text-gray-900 lg:text-[38px]">{label}</h1>
        {description && (
          <p className="mt-2 text-[17px] leading-relaxed text-gray-700">
            {description}
          </p>
        )}
        {data && (
          <p className="mt-1 text-[17px] text-gray-700">
            {years && `${years} · `}
            {data.count} {data.count === 1 ? "discourse" : "discourses"}
          </p>
        )}
      </div>

      <div className="relative mb-4">
        <IoSearch
          size={18}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search within ${volume ? `Volume ${volume}` : topic || book}…`}
          aria-label={`Search within ${label}`}
          className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-10 text-base text-gray-800 shadow-sm outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
        />
        {searching && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <IoClose size={18} />
          </button>
        )}
      </div>

      {isLoading && (
        <div className="flex justify-center py-16">
          <FaSpinner className="animate-spin text-orange-400" size={28} />
        </div>
      )}
      {isError && (
        <p className="py-16 text-center text-gray-600">
          Could not load this collection. Please try again shortly.
        </p>
      )}

      {data && !searching && (
        <div className="pb-10">
          <ChapterList>
            {data.chapters.map((chapter, i) => (
              <ChapterRow
                key={chapter.id}
                chapter={chapter}
                previous={data.chapters[i - 1]}
                readerQS={readerQS} showVolume={showVolume} numbered={numbered} fullCitation={Boolean(topic)}
              />
            ))}
          </ChapterList>
        </div>
      )}

      {data && searching && (
        <div className="flex flex-col gap-2 pb-10">
          <p className="flex items-center gap-2 text-base text-gray-700">
            {resultCount} {resultCount === 1 ? "match" : "matches"} in {topic ? "this topic" : "this collection"}
            {scoped.isFetching && (
              <FaSpinner className="animate-spin text-orange-400" size={12} />
            )}
          </p>

          {resultCount > 0 && (
            <ChapterList>
              {titleMatches.map((chapter) => (
                <ChapterRow key={chapter.id} chapter={chapter} readerQS={readerQS} showVolume={showVolume} numbered={numbered} fullCitation={Boolean(topic)} />
              ))}
              {bodyMatches.map(({ chapter, quote }) => (
                <ChapterRow key={chapter.id} chapter={chapter} readerQS={readerQS} showVolume={showVolume} numbered={numbered} fullCitation={Boolean(topic)} quote={quote} />
              ))}
            </ChapterList>
          )}

          {/* The backend enforces the scope rather than widening it, so an
              empty result really does mean "not in this collection". */}
          {resultCount === 0 && !scoped.isFetching && (
            <p className="py-10 text-center text-gray-600">
              Nothing in {label} matches &ldquo;{trimmed}&rdquo;.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
