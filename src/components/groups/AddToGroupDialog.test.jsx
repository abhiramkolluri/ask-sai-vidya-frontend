import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import AddToGroupDialog from "./AddToGroupDialog";

const mockAdd = jest.fn(async () => ({}));
let mockTarget;
jest.mock("../../contexts/StudyGroupsContext", () => ({
  useStudyGroups: () => ({
    addTarget: mockTarget, closeAddToGroup: () => {}, groups: [{ id: "g1", name: "Gita Circle" }],
    addItemToGroup: mockAdd, notify: () => {}, loadGroups: () => {},
  }),
}));
jest.mock("../../contexts/SavedDiscoursesContext", () => ({
  useSavedDiscourses: () => ({
    savedDiscourses: [
      { id: "s1", discourse: { highlights: [{ id: "1" }, { id: "2" }] } },
      { id: "s2", discourse: { highlights: [] } },
    ],
  }),
}));
jest.mock("./CreateGroupDialog", () => () => null);

const saved = (id) => ({ kind: "discourse", label: "Love", payload: { saved_discourse_id: id } });
const show = (target) => {
  mockTarget = target;
  return render(<MemoryRouter><AddToGroupDialog /></MemoryRouter>);
};
beforeEach(() => mockAdd.mockClear());

test("private notes stay private unless the box is ticked", async () => {
  show(saved("s1"));
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByText(/my 2 private highlights/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("Gita Circle"));
  await waitFor(() => expect(mockAdd).toHaveBeenCalledWith("g1", saved("s1")));
});

test("ticking the box shares them, and doesn't carry over to the next discourse", async () => {
  const page = show(saved("s1"));
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("Gita Circle"));
  await waitFor(() => expect(mockAdd).toHaveBeenCalled());
  expect(mockAdd.mock.calls[0][1].payload.include_annotations).toBe(true);
  mockTarget = saved("s1");
  page.rerender(<MemoryRouter><AddToGroupDialog /></MemoryRouter>);
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});

test("no box when there is nothing private to share", () => {
  show(saved("s2"));
  expect(screen.queryByRole("checkbox")).toBeNull();
});

test("sharing one comment shows the comment that will be shared", () => {
  show({ kind: "discourse", annotationCount: 1, label: "x", payload: { annotations: [{ text: "x", comment: "my thought" }] } });
  expect(screen.getByText(/my thought/)).toBeInTheDocument();
});
