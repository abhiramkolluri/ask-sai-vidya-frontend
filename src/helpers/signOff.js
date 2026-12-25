// Most discourses close with a line saying where and when they were given:
// "Rajahmundry, 4-1-1974", "Discourse in Bombay, 26 Jan 1985".
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const DAY = "\\d{1,2}(?:st|nd|rd|th)?";
const DATE = new RegExp(
  [
    "\\b\\d{1,2}\\s*[-/.]\\s*\\d{1,2}\\s*[-/.]\\s*(?:\\d{2,4})?", // 4-1-1974
    `\\b${MONTH}\\s+${DAY}\\b`, // Oct 20, 1969
    `\\b${DAY}\\s+(?:of\\s+)?${MONTH},?\\s*\\d{4}`, // 26 Jan 1985
    `\\b${MONTH},?\\s+(?:19|20)\\d\\d`, // September 1983
    ",\\s*(?:19|20)\\d\\d[.)]*$", // Vijayadashami, 1953
  ].join("|"),
  "i"
);

// Index of the closing place-and-date line, or -1 when the discourse has none.
export function signOffIndex(lines) {
  let last = lines.length - 1;
  while (last >= 0 && !lines[last].trim()) last -= 1;
  if (last < 1) return -1;
  const text = lines[last].trim();
  return text.length <= 200 && DATE.test(text) ? last : -1;
}
