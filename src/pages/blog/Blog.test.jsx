import React from "react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import Blog from "./Blog";

const mockUser = { email: "me@x.com", token: "t" };
const mockApi = jest.fn();
const mockNotify = jest.fn();
const mockSave = jest.fn(async () => ({ id: "s1" }));
const mockGroups = [{ id: "g1", name: "Gita Circle", role: "member" }];
let mockSidebar;
let mockPopover;
jest.mock("../../contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock("../../contexts/StudyGroupsContext", () => ({
  useStudyGroups: () => ({ api: mockApi, groups: mockGroups, openAddToGroup: () => {}, notify: mockNotify }),
  discoursePayload: () => ({}),
}));
jest.mock("../../contexts/SavedDiscoursesContext", () => {
  const saved = [{
    id: "s1", bookmarked: true,
    discourse: { title: "Love", source_url: "/blog/d1", highlights: [{ id: "p1", text: "My private passage", comment: null }] },
  }];
  const byTitle = () => saved[0];
  return {
    useSavedDiscourses: () => ({
      savedDiscourses: saved, loadingSaved: false, getSavedDiscourseByTitle: byTitle, saveHighlights: mockSave,
    }),
  };
});
jest.mock("../../helpers/apiRoute", () => ({
  fetchBlogPost: async (id) => ({ _id: id, title: "Love", collection: "Vahini", content: "Love is God.", date: "2000" }),
}));
jest.mock("../../components/highlights/HighlightsSidebar", () => (props) => { mockSidebar = props; return null; });
jest.mock("../../components/chat/TextHighlightPopover", () => (props) => { mockPopover = props; return null; });
jest.mock("../../components/groups/GroupView", () => ({ GROUP_POLL_MS: 15000 }));
jest.mock("../../components/collections/useCollections", () => ({ useCollectionChapters: () => ({}) }));
jest.mock("../../components/collections/ChapterNavBar", () => () => null);
jest.mock("../../components/Navbar", () => () => null);
jest.mock("../../components/logo/Logo", () => () => null);

const note = (id, author_email) => ({ id, text: `Passage ${id}`, comment: "c", author_email, author_name: "A" });
const copy = { link: "/blog/d1", annotations: [note("a1", "me@x.com"), note("a2", "other@x.com")] };
let go;
const Nav = () => { go = useNavigate(); return null; };
const open = (path) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <Nav />
      <Routes><Route path="/blog/:slugId" element={<Blog />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>
);
const texts = () => mockSidebar?.highlights.map((h) => h.text);
const GROUP = "/blog/d1?group=g1&gd=x1";

beforeEach(() => {
  mockSidebar = undefined;
  mockGroups[0].role = "member";
  mockSave.mockClear();
  mockNotify.mockClear();
  mockApi.mockReset();
  mockApi.mockImplementation(async () => copy);
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.matchMedia = () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} });
});

test("a highlight in the group goes only to the group", async () => {
  open(GROUP);
  await waitFor(() => expect(texts()).toEqual(["Passage a1", "Passage a2"]));
  expect(mockPopover.audience).toBe("Shared with Gita Circle");
  mockApi.mockResolvedValueOnce(note("a3", "me@x.com"));
  await act(async () => { await mockPopover.onHighlight("Love is God."); });
  expect(mockApi).toHaveBeenCalledWith("groups/g1/discourses/x1/annotations", {
    method: "POST", body: { text: "Love is God.", comment: null },
  });
  expect(mockSave).not.toHaveBeenCalled();
});

test("a highlight outside the group is saved only privately", async () => {
  open("/blog/d1");
  await waitFor(() => expect(texts()).toEqual(["My private passage"]));
  expect(mockPopover.audience).toBe("Only you can see this");
  await act(async () => { await mockPopover.onHighlight("Love is God."); });
  expect(mockSave.mock.calls[0][1].map((h) => h.text)).toEqual(["My private passage", "Love is God."]);
  expect(mockApi).not.toHaveBeenCalled();
});

test("a late group update can't reach the private copy of the same discourse", async () => {
  let answer;
  mockApi.mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
  open(GROUP);
  await waitFor(() => expect(answer).toBeDefined());
  act(() => go("/blog/d1"));
  await waitFor(() => expect(texts()).toEqual(["My private passage"]));
  await act(async () => answer(copy));
  expect(texts()).toEqual(["My private passage"]);
  await act(async () => { await mockPopover.onHighlight("Love is God."); });
  expect(mockSave.mock.calls[0][1].map((h) => h.text)).toEqual(["My private passage", "Love is God."]);
});

test("nothing is written when the link's discourse isn't the one on screen", async () => {
  mockApi.mockImplementation(async () => ({ ...copy, link: "/blog/other" }));
  open(GROUP);
  expect(await screen.findByText(/points to a different discourse/)).toBeInTheDocument();
  expect(texts()).toEqual([]);
  await act(async () => { await mockPopover.onHighlight("Love is God."); });
  expect(mockApi.mock.calls.filter(([, o]) => o?.method === "POST")).toHaveLength(0);
  expect(mockSave).not.toHaveBeenCalled();
});

test("losing access clears the group's notes and blocks writing", async () => {
  mockApi.mockImplementation(async () => { throw Object.assign(new Error("no"), { status: 404 }); });
  open(GROUP);
  expect(await screen.findByText(/you're not a member/)).toBeInTheDocument();
  await act(async () => { expect(await mockPopover.onComment("hi", "Love is God.")).toBe(false); });
  expect(mockApi.mock.calls.filter(([, o]) => o?.method === "POST")).toHaveLength(0);
  expect(mockSave).not.toHaveBeenCalled();
});

test("only the author can edit; the author and the group's owner can delete", async () => {
  const first = open(GROUP);
  await waitFor(() => expect(mockSidebar?.highlights).toHaveLength(2));
  const rights = () => mockSidebar.highlights.map((h) => [h.can_edit, h.can_remove]);
  expect(rights()).toEqual([[true, true], [false, false]]);
  first.unmount();
  mockGroups[0].role = "owner";
  open(GROUP);
  await waitFor(() => expect(rights()).toEqual([[true, true], [false, true]]));
});
