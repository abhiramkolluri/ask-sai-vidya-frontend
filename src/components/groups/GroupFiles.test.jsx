import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import GroupFiles from "./GroupFiles";

const mockApi = jest.fn();
const mockNotify = jest.fn();
jest.mock("../../contexts/StudyGroupsContext", () => ({
  useStudyGroups: () => ({ api: mockApi, notify: mockNotify }),
  splitSavedTitle: (title) => ({ title }),
}));

const now = new Date().toISOString();
const folder = (id, name, parent_id = null, created_by = "a@x.com") => ({ id, name, parent_id, created_by });
const file = (id, name, folder_id = null, uploaded_by = "a@x.com") => ({
  id, name, folder_id, size: 2048, uploaded_by, uploaded_by_name: "Asha", uploaded_at: now,
});
let data;
beforeEach(() => {
  mockNotify.mockReset();
  data = {
    folders: [folder("s10", "Session 10"), folder("s2", "Session 2"), folder("h", "Handouts", "s2")],
    files: [file("f1", "Welcome.pdf"), file("f2", "Questions.pptx", "s2")],
  };
  mockApi.mockReset();
  mockApi.mockImplementation(async (path, { method = "GET" } = {}) => {
    if (method === "GET" && path === "groups/g/files") return data;
    if (method === "POST" && path === "groups/g/files") {
      return { file: { id: "new" }, upload_url: "https://store/put", content_type: "application/pdf" };
    }
    return {};
  });
  global.fetch = jest.fn(async () => ({ ok: true }));
});

const show = (props) => render(<GroupFiles groupId="g" isOwner={false} myEmail="b@x.com" {...props} />);
const names = () => screen.getAllByRole("listitem").map((li) => li.querySelector("span span").textContent);
const pick = (...picked) =>
  fireEvent.change(screen.getByLabelText("Choose slides to upload"), { target: { files: picked } });

test("browses folders, with sessions in number order", async () => {
  show();
  await screen.findByText("Session 2");
  expect(names()).toEqual(["Session 2", "Session 10", "Welcome.pdf"]);
  fireEvent.click(screen.getByText("Session 2"));
  expect(names()).toEqual(["Handouts", "Questions.pptx"]);
  fireEvent.click(screen.getByText("All slides"));
  expect(names()).toContain("Welcome.pdf");
});

test("uploads straight to storage, into the open folder", async () => {
  show();
  fireEvent.click(await screen.findByText("Session 2"));
  const deck = new File(["abc"], "New.pdf");
  pick(deck);
  await waitFor(() => expect(mockNotify).toHaveBeenCalledWith("Uploaded 1 file"));
  expect(mockApi).toHaveBeenCalledWith("groups/g/files", {
    method: "POST", body: { name: "New.pdf", size: 3, folder_id: "s2" },
  });
  expect(global.fetch).toHaveBeenCalledWith("https://store/put", {
    method: "PUT", headers: { "Content-Type": "application/pdf" }, body: deck,
  });
  expect(mockApi).toHaveBeenCalledWith("groups/g/files/new/complete", { method: "POST" });
});

test("a failed upload is reported and the rest continue", async () => {
  global.fetch.mockResolvedValueOnce({ ok: false });
  show();
  await screen.findByText("Session 2");
  pick(new File(["a"], "One.pdf"), new File(["b"], "Two.pdf"));
  await waitFor(() => expect(mockNotify).toHaveBeenCalledWith("Uploaded 1 file"));
  expect(mockNotify).toHaveBeenCalledWith(expect.stringMatching(/^One.pdf:/), { tone: "error" });
});

test("a file that is too large is refused before uploading", async () => {
  show();
  await screen.findByText("Session 2");
  const big = new File(["a"], "Big.pdf");
  Object.defineProperty(big, "size", { value: 26 * 1024 * 1024 });
  pick(big);
  await waitFor(() => expect(mockNotify).toHaveBeenCalledWith(expect.stringMatching(/over 25 MB/), { tone: "error" }));
  expect(global.fetch).not.toHaveBeenCalled();
});

test("only the group owner can delete; the uploader can still rename and move", async () => {
  const uploader = show({ myEmail: "a@x.com" });
  expect(await screen.findByLabelText("Edit Welcome.pdf")).toBeInTheDocument();
  expect(screen.getByLabelText("Edit Session 2")).toBeInTheDocument();
  expect(screen.queryByLabelText(/^Delete/)).toBeNull();
  uploader.unmount();
  const { unmount } = show();
  await screen.findByText("Welcome.pdf");
  expect(screen.getByLabelText("Download Welcome.pdf")).toBeInTheDocument();
  expect(screen.queryByLabelText(/^(Delete|Edit)/)).toBeNull();
  unmount();
  show({ isOwner: true });
  expect(await screen.findByLabelText("Delete Welcome.pdf")).toBeInTheDocument();
});

test("moves a file, and shows the reason when that fails", async () => {
  show({ isOwner: true });
  fireEvent.click(await screen.findByLabelText("Edit Welcome.pdf"));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("Session 2 / Handouts")).toBeInTheDocument();
  fireEvent.change(dialog.getByLabelText("Folder"), { target: { value: "h" } });
  mockApi.mockRejectedValueOnce(new Error("Already there"));
  fireEvent.click(dialog.getByText("Save"));
  expect(await dialog.findByText("Already there")).toBeInTheDocument();
  fireEvent.click(dialog.getByText("Save"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(mockApi).toHaveBeenCalledWith("groups/g/files/f1", {
    method: "PUT", body: { name: "Welcome.pdf", folder_id: "h" },
  });
});

test("a PDF opens in a new tab, which closes if the link fails", async () => {
  const tab = { location: {}, close: jest.fn() };
  window.open = jest.fn(() => tab);
  show();
  const pdf = await screen.findByText("Welcome.pdf");
  mockApi.mockResolvedValueOnce({ url: "https://store/get" });
  fireEvent.click(pdf);
  await waitFor(() => expect(tab.location.href).toBe("https://store/get"));
  mockApi.mockRejectedValueOnce(new Error("Gone"));
  fireEvent.click(pdf);
  await waitFor(() => expect(tab.close).toHaveBeenCalled());
});

test("shows why slides can't load, with a retry", async () => {
  mockApi.mockRejectedValueOnce(new Error("Not set up"));
  show();
  expect(await screen.findByText(/Not set up/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("Try again"));
  expect(await screen.findByText("Session 2")).toBeInTheDocument();
});
