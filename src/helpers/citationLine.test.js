import { citationDate, citationLine, citationSource } from "./citationLine";

test("Sathya Sai Speaks shows volume and discourse number", () => {
  expect(
    citationSource({ book: "Sathya Sai Speaks", collection: "Sathya Sai Speaks", volume: 11, chapter_index: 53 })
  ).toBe("Sathya Sai Speaks, Volume 11, Discourse 54");
});

test("a volume without a discourse number, and neither", () => {
  expect(citationSource({ collection: "Sathya Sai Speaks", volume: 2, chapter_index: null })).toBe(
    "Sathya Sai Speaks, Volume 2"
  );
  expect(citationSource({ collection: "Sathya Sai Speaks" })).toBe("Sathya Sai Speaks");
});

test("collection names that already hold the volume are not repeated", () => {
  const collection = "SSS, Vol 14Disc. 60";
  const expected = "Sathya Sai Speaks, Volume 14, Discourse 60";
  expect(citationSource({ collection })).toBe(expected);
  expect(citationSource({ collection, volume: 14, chapter_index: 59 })).toBe(expected);
});

test("other books show their chapter", () => {
  expect(citationSource({ collection: "Prema Vahini", chapter_index: 0 })).toBe("Prema Vahini, Chapter 1");
  expect(citationSource({ book: "Summer Showers", collection: "Summer Showers 1972", chapter_index: 2 })).toBe(
    "Summer Showers 1972, Chapter 3"
  );
});

test("date falls back to the older field name", () => {
  expect(citationDate({ date: "Dec 24, 1972" })).toBe("Dec 24, 1972");
  expect(citationDate({ date_authored: "Dec 24, 1972" })).toBe("Dec 24, 1972");
  expect(citationDate({})).toBe("");
});

test("the full line puts the date in parentheses, or leaves it out", () => {
  const citation = { collection: "Sathya Sai Speaks", volume: 11, chapter_index: 53, date: "Dec 24, 1972" };
  expect(citationLine(citation)).toBe("Sathya Sai Speaks, Volume 11, Discourse 54 (Dec\u00a024,\u00a01972)");
  expect(citationLine({ collection: "Prema Vahini", chapter_index: 0 })).toBe("Prema Vahini, Chapter 1");
});

test("an unpublished discourse is not credited to Sathya Sai Speaks", () => {
  expect(
    citationLine({ book: "Unpublished Discourses", collection: "Sathya Sai Speaks", date: "Feb 13, 1972" })
  ).toBe("Unpublished Discourses (Feb\u00a013,\u00a01972)");
});
