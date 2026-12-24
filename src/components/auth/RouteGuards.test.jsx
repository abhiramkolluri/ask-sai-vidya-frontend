import React from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { PrivateRoute, ProtectedRoute } from "./RouteGuards";

let mockUser;
jest.mock("../../contexts/AuthContext", () => ({ useAuth: () => ({ user: mockUser }) }));

const INVITE = "/home?tab=groups&group=g1";
const Where = () => {
  const { pathname, search } = useLocation();
  return <p data-testid="at">{pathname + search}</p>;
};
const App = ({ start }) => (
  <MemoryRouter initialEntries={[start]}>
    <Routes>
      <Route element={<ProtectedRoute />}><Route path="/signin" element={<Where />} /></Route>
      <Route element={<PrivateRoute />}><Route path="/home" element={<Where />} /></Route>
    </Routes>
  </MemoryRouter>
);
const at = () => screen.getByTestId("at").textContent;

beforeEach(() => {
  mockUser = null;
  sessionStorage.clear();
});

test("signing in returns to the invitation link that was followed", () => {
  const page = render(<App start={INVITE} />);
  expect(at()).toBe("/signin");
  mockUser = { email: "a@example.com" };
  page.rerender(<App start={INVITE} />);
  expect(at()).toBe(INVITE);
});

test("the link survives leaving the site for Google sign-in", () => {
  render(<App start={INVITE} />).unmount();
  mockUser = { email: "a@example.com" };
  render(<App start="/signin?success=true" />);
  expect(at()).toBe(INVITE);
});

test("the link is used once, then sign-in goes home", () => {
  render(<App start={INVITE} />).unmount();
  mockUser = { email: "a@example.com" };
  render(<App start="/signin" />).unmount();
  render(<App start="/signin" />);
  expect(at()).toBe("/home");
});

test("signing out does not hand the page to the next person", () => {
  mockUser = { email: "a@example.com" };
  const page = render(<App start={INVITE} />);
  mockUser = null;
  page.rerender(<App start={INVITE} />);
  expect(at()).toBe("/signin");
  mockUser = { email: "b@example.com" };
  page.rerender(<App start={INVITE} />);
  expect(at()).toBe("/home");
});

test("a stored address outside the app is ignored", () => {
  sessionStorage.setItem("asv_return_to", "//evil.example/home");
  mockUser = { email: "a@example.com" };
  render(<App start="/signin" />);
  expect(at()).toBe("/home");
});
