import React from "react";
import { MemoryRouter } from "react-router-dom";
import { act, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import Chatpage from "./Chatpage";

let mockUser;
let mockChatBox;
jest.mock("../../contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock("../../contexts/SavedDiscoursesContext", () => {
  const value = { savedDiscourses: [], saveDiscourse: () => {}, removeBookmark: () => {}, loadSavedDiscourses: () => {} };
  return { useSavedDiscourses: () => value };
});
jest.mock("../../helpers/apiRoute", () => ({ apiRoute: (path) => `/${path}` }));
jest.mock("../../components/chatbox/ChatBox", () => (props) => {
  mockChatBox = props;
  return <div data-testid="open-thread">{props.selectedThreadId}</div>;
});
jest.mock("../../components/sidenav/SideNav", () => () => null);
jest.mock("../../components/browse/BrowseTab", () => () => null);
jest.mock("../../components/collections/CollectionsTab", () => () => null);
jest.mock("../../components/howto/HowToTab", () => () => null);
jest.mock("../../components/groups/GroupView", () => () => null);
jest.mock("../../components/Navbar", () => () => null);

const NEW_ID = "11111111-1111-4111-8111-111111111111";
const OLD_ID = "22222222-2222-4222-8222-222222222222";
const asked = [{ question: "What is love?", reply: {} }];
const oldThread = { id: OLD_ID, title: "What is love?", messages: asked };

let stored;
const calls = (method) => global.fetch.mock.calls.filter(([, options]) => options.method === method);
const open = () => render(<MemoryRouter initialEntries={["/home"]}><Chatpage /></MemoryRouter>);
const expectOpen = (id) => waitFor(() => expect(screen.getByTestId("open-thread")).toHaveTextContent(id));

beforeEach(() => {
  window.matchMedia = () => ({ matches: true });
  // A new token stands in for a fresh page load.
  mockUser = { email: "a@example.com", token: `token-${Math.random()}` };
  stored = [oldThread];
  global.fetch = jest.fn(async (url, { method, body }) => {
    if (method === "POST") {
      const thread = { id: NEW_ID, title: "New Chat", messages: [] };
      stored = [thread, ...stored];
      return { ok: true, json: async () => thread };
    }
    if (method === "PUT") {
      const id = url.split("/").pop();
      stored = stored.map((t) => (t.id === id ? { ...t, ...JSON.parse(body) } : t));
    }
    return { ok: true, json: async () => stored };
  });
});

test("opening the site starts on a new thread, not the latest one", async () => {
  open();
  await expectOpen(NEW_ID);
  expect(calls("POST")).toHaveLength(1);
});

test("an unused empty thread is reused instead of creating another", async () => {
  stored = [oldThread, { id: "empty", title: "New Chat", messages: [] }];
  open();
  await expectOpen("empty");
  expect(calls("POST")).toHaveLength(0);
});

test("coming back from a discourse keeps the thread that was open", async () => {
  const page = open();
  await expectOpen(NEW_ID);
  act(() => mockChatBox.setSelectedThreadId(OLD_ID));
  await expectOpen(OLD_ID);
  page.unmount();
  open();
  await expectOpen(OLD_ID);
});

test("closing the tab never deletes a thread with a question in it", async () => {
  open();
  await expectOpen(NEW_ID);
  await act(async () => mockChatBox.addThread({ id: NEW_ID, title: "What is love?", messages: asked }));
  await act(async () => { window.dispatchEvent(new Event("beforeunload")); });
  expect(calls("DELETE")).toHaveLength(0);
});

test("closing the tab on an unused thread cleans it up", async () => {
  open();
  await expectOpen(NEW_ID);
  await act(async () => { window.dispatchEvent(new Event("beforeunload")); });
  expect(calls("DELETE")).toHaveLength(1);
});
