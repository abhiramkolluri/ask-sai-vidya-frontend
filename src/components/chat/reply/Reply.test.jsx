import React from "react";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import Reply from "./Reply";

jest.mock("../../../contexts/SavedDiscoursesContext", () => {
  // One stable object: a new array per render would re-run Reply's effects forever.
  const value = { savedDiscourses: [], isDiscourseBookmarked: () => false, getDiscourseByTitle: () => null };
  return { useSavedDiscourses: () => value };
});
jest.mock("../../../contexts/StudyGroupsContext", () => ({
  useStudyGroups: () => ({ openAddToGroup: () => {}, notify: () => {} }),
  discoursePayload: () => ({}),
}));
jest.mock("../../followups/FollowUpQuestions", () => () => null);

beforeEach(() => {
  window.matchMedia = () => ({ matches: true });
});

test("a search result names its book, volume, discourse and date", () => {
  const citations = [
    {
      _id: "a",
      title: "He Whom Christ Announced",
      collection: "Sathya Sai Speaks",
      book: "Sathya Sai Speaks",
      volume: 11,
      chapter_index: 53,
      date: "Dec 24, 1972",
      best_sentence: "A quote.",
    },
  ];
  render(
    <MemoryRouter>
      <Reply question="Christ" reply={{ citations }} />
    </MemoryRouter>
  );
  expect(screen.getByText("He Whom Christ Announced")).toBeInTheDocument();
  expect(screen.getByText("Sathya Sai Speaks, Volume 11, Discourse 54")).toBeInTheDocument();
  expect(screen.getByText("Dec 24, 1972")).toBeInTheDocument();
});
