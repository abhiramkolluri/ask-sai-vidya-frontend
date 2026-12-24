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
  if (/\bVolume \d/.test(stored)) return stored;

  const hasVolume = volume != null;
  return [
    // `collection` keeps the year of a series ("Summer Showers 1972").
    stored || book,
    hasVolume ? `Volume ${volume}` : null,
    chapterIndex != null ? `${hasVolume ? "Discourse" : "Chapter"} ${chapterIndex + 1}` : null,
  ]
    .filter(Boolean)
    .join(", ");
};

// Citations saved before the API sent `date` have it as `date_authored`.
export const citationDate = (citation) => citation?.date || citation?.date_authored || "";
