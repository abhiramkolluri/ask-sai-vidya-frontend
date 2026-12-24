import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import GroupView from "./GroupView";
import { StudyGroupsProvider } from "../../contexts/StudyGroupsContext";

const mockUser = { email: "b@example.com", token: "t" };
jest.mock("../../contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock("../../helpers/apiRoute", () => ({ apiRoute: (path) => `/${path}` }));
jest.mock("../common/DecorativeBackground", () => () => null);

const group = { id: "g1", name: "Gita Circle", description: "Weekly reading", role: "member" };
let annotations;
let threads;
let joined;
let invited;
beforeEach(() => {
  joined = false;
  invited = true;
  annotations = [];
  threads = [];
  global.fetch = jest.fn(async (url) => {
    const ok = (data) => ({ ok: true, status: 200, json: async () => data });
    if (url === "/groups/g1/invites/accept") { joined = true; invited = false; return ok({}); }
    if (url === "/groups/g1/invites/decline") { invited = false; return ok({}); }
    if (url === "/groups") {
      return ok({ groups: joined ? [group] : [], invites: invited ? [{ ...group, invited_by_name: "Asha" }] : [] });
    }
    if (url === "/users/me") return ok({ email: mockUser.email });
    if (!joined || url.startsWith("/users/lookup")) return { ok: false, status: 404, json: async () => ({ error: "Study group not found" }) };
    if (url === "/groups/g1") return ok({ ...group, members: [] });
    if (url === "/groups/g1/discourses") return ok([{ id: "d1", title: "Love All", link: "/blog/x", added_by: mockUser.email, annotations }]);
    if (url === "/groups/g1/threads") return ok(threads);
    return ok([]);
  });
});

const openLink = () =>
  render(
    <MemoryRouter initialEntries={["/home?tab=groups&group=g1"]}>
      <StudyGroupsProvider><GroupView /></StudyGroupsProvider>
    </MemoryRouter>
  );

test("an invitation link opens that group's invitation, and joining opens the group", async () => {
  openLink();
  expect(await screen.findByText("Asha invited you to join")).toBeInTheDocument();
  expect(screen.getByText("Gita Circle")).toBeInTheDocument();
  // The group itself is hidden from invitees, so it must not be requested yet.
  expect(global.fetch).not.toHaveBeenCalledWith("/groups/g1", expect.anything());
  fireEvent.click(screen.getByText("Join group"));
  expect(await screen.findByText("Invite")).toBeInTheDocument();
  expect(screen.getByText("Slides")).toBeInTheDocument();
  expect(screen.queryByText("Activity")).toBeNull();
  expect(screen.getByText("Gita Circle")).toBeInTheDocument();
});

test("someone without an account can be invited by email but not by username", async () => {
  invited = false;
  joined = true;
  openLink();
  fireEvent.click(await screen.findByText("Invite"));
  const box = screen.getByPlaceholderText(/@username/);
  const send = () => screen.getByText("Send invite").closest("button");
  fireEvent.change(box, { target: { value: "nobody" } });
  expect(await screen.findByText(/No Ask Sai Vidya user/)).toBeInTheDocument();
  expect(send()).toBeDisabled();
  fireEvent.change(box, { target: { value: "new@example.com" } });
  expect(await screen.findByText(/We'll email them a link/)).toBeInTheDocument();
  expect(send()).toBeEnabled();
});

test.each([["member", 0], ["owner", 1]])("a %s sees %i delete buttons on a discourse they added", async (role, count) => {
  invited = false;
  joined = true;
  group.role = role;
  openLink();
  expect(await screen.findByText("Love All")).toBeInTheDocument();
  expect(screen.queryAllByTitle("Remove from group")).toHaveLength(count);
  expect(screen.queryAllByText("Delete")).toHaveLength(count); // the whole group
  group.role = "member";
});

test("the Annotations tab lists highlights and comments, newest first, and picks up new ones", async () => {
  invited = false;
  joined = true;
  const note = (id, text, comment, created_at) => ({ id, text, comment, created_at, author_name: "Asha" });
  annotations = [note("a1", "Love is God", null, "2026-12-01T00:00:00Z")];
  threads = [{ id: "t1", title: "What is dharma?", message_count: 1 }];
  openLink();
  fireEvent.click(await screen.findByText("Annotations"));
  expect(screen.queryByText("Conversations")).toBeNull();
  expect(screen.getByText("Love is God")).toBeInTheDocument();
  expect(screen.getByText("What is dharma?")).toBeInTheDocument();
  expect(screen.getByText("Love All")).toHaveAttribute("href", "/blog/x?group=g1&gd=d1");
  annotations = [...annotations, note("a2", "Duty is God", "Discuss Sunday", "2026-12-02T00:00:00Z")];
  fireEvent(document, new Event("visibilitychange")); // coming back to the tab refreshes
  expect(await screen.findByText("Discuss Sunday")).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Duty is God");
});

test("declining goes to the list of groups", async () => {
  openLink();
  fireEvent.click(await screen.findByText("Decline"));
  expect(await screen.findByText("No study groups yet")).toBeInTheDocument();
});

test("a link to a group this account can't see says which account is signed in", async () => {
  invited = false;
  openLink();
  await waitFor(() => expect(screen.getByText(/signed in as b@example.com/)).toBeInTheDocument());
});
