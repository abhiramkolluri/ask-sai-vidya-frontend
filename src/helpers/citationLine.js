import { formatCollection } from "./formatCollection";

// Where a discourse was published, for the line under its title:
//   "Sathya Sai Speaks, Volume 11, Discourse 54"
//   "Prema Vahini, Chapter 3"
// Built from whatever the citation has. Older saved chats carry only
// `collection`, whose Sathya Sai Speaks form ("SSS, Vol 14Disc. 44") already
// contains the volume and discourse number.
export const citationSource = (citation) => {
  const { book, collection, volume, chapter_index: chapterIndex } = citation || {};
  const stored = (formatCollection(collection) || "").replace(/\bVol\.?\s+(?=\d)/g, "Volume ");
  const hasVolume = volume != null;
  if (/\bVolume \d/.test(stored) && !(book && hasVolume)) return stored;

  return [
    // `collection` keeps the year of a series ("Summer Showers 1972").
    // Of a volume it repeats the number and adds its years, so `book` is used there.
    hasVolume || book === "Unpublished Discourses" ? book || stored : stored || book,
    hasVolume ? `Volume ${volume}` : null,
    chapterIndex != null ? `${hasVolume ? "Discourse" : "Chapter"} ${chapterIndex + 1}` : null,
  ]
    .filter(Boolean)
    .join(", ");
};

// Citations saved before the API sent `date` have it as `date_authored`.
export const citationDate = (citation) => citation?.date || citation?.date_authored || "";

// The whole citation on one line, date in parentheses:
//   "Sathya Sai Speaks, Volume 11, Discourse 54 (Dec 24, 1972)"
export const citationLine = (citation, source = citationSource(citation)) => {
  // Non-breaking spaces, so a narrow screen wraps the date as one piece.
  const date = citationDate(citation).replace(/ /g, "\u00a0");
  return [source, date && `(${date})`].filter(Boolean).join(" ");
};
