import { collectionLabel, groupByDecade, yearRange } from "./collectionLabel";
import { matchScore, skeleton } from "./searchMatch";

const book = "Sathya Sai Speaks";

test("names every kind of collection", () => {
  expect(collectionLabel({ book, volume: "11" })).toBe("Sathya Sai Speaks, Volume 11");
  expect(collectionLabel({ book, year: "1972" })).toBe("Sathya Sai Speaks 1972");
  expect(collectionLabel({ book, undated: true })).toBe("Sathya Sai Speaks, undated");
  expect(collectionLabel({ book: "Prema Vahini" })).toBe("Prema Vahini");
});

test("shows a volume's years once when they are the same", () => {
  expect(yearRange({ year_start: 1971, year_end: 1972 })).toBe("1971–1972");
  expect(yearRange({ year_start: 1972, year_end: 1972 })).toBe("1972");
  expect(yearRange({})).toBe("");
});

test("groups by decade, with undated entries last", () => {
  const groups = groupByDecade([{ year_start: 1956 }, { year: 1963 }, { year: 1972 }, { undated: true }]);
  expect(groups.map((g) => [g.title, g.items.length])).toEqual([
    ["1950s and 1960s", 2],
    ["1970s", 1],
    ["Date not known", 1],
  ]);
});

test("a number in a search has to match", () => {
  const score = (text, q) => matchScore(text, q, skeleton(q));
  expect(score("Sathya Sai Speaks, Volume 11", "vol 11")).toBeGreaterThan(0);
  expect(score("Sathya Sai Speaks, Volume 12", "vol 11")).toBe(0);
  expect(score("Summer Showers 1976", "summer 1976")).toBeGreaterThan(0);
  expect(score("Summer Showers 1977", "summer 1976")).toBe(0);
});
