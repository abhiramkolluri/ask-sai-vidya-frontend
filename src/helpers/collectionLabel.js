// A collection's name wherever one is shown:
//   "Sathya Sai Speaks, Volume 11", "Summer Showers 1976", "Prema Vahini", or a topic's own name
export function collectionLabel({ book, topic, volume, year, undated }) {
  if (topic) return topic;
  if (volume) return `${book}, Volume ${volume}`;
  if (year) return `${book} ${year}`;
  if (undated) return `${book}, undated`;
  return book;
}

// "1971–1972", or one year when they are the same.
export function yearRange({ year_start: start, year_end: end }) {
  if (!start) return "";
  return start === end ? String(start) : `${start}–${end}`;
}

// Entries under decade headings. The few before 1960 join the 1960s.
export function groupByDecade(entries) {
  const groups = new Map();
  entries.forEach((entry) => {
    const year = entry.year || entry.year_start;
    const decade = year ? Math.max(1960, Math.floor(year / 10) * 10) : null;
    if (!groups.has(decade)) groups.set(decade, []);
    groups.get(decade).push(entry);
  });
  return [...groups.entries()].map(([decade, items]) => ({
    title: decade === null ? "Date not known" : decade === 1960 ? "1950s and 1960s" : `${decade}s`,
    items,
  }));
}
