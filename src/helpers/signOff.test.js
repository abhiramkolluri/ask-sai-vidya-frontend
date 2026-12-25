import { signOffIndex } from "./signOff";

test.each([
  "Rajahmundry, 4-1-1974",
  "Vijayadashami, Prasanthi Nilayam, Oct 20, 1969.",
  "Discourse in Bombay, 26 Jan 1985",
  "(From Divine Discourse on 26th April, 1988 at “Sai Sruti”, Kodaikanal)",
  "Prasanthi Nilayam, Vijayadashami, 1953",
])("finds the sign-off %s", (line) => {
  expect(signOffIndex(["Live in love.", line, "", " "])).toBe(1);
});

test.each(["Then you are perfect men.", "Live in love with everybody.", "Types of Meetings"])(
  "leaves the closing words %s alone",
  (line) => {
    expect(signOffIndex(["Live in love.", line])).toBe(-1);
  }
);

test("only the last line counts, and a lone line is not a sign-off", () => {
  expect(signOffIndex(["Bombay, 3-3-1974", "Live in love."])).toBe(-1);
  expect(signOffIndex(["Bombay, 3-3-1974"])).toBe(-1);
});
