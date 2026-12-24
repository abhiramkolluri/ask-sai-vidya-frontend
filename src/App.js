import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
// import { ReactQueryDevtools } from "react-query/devtools";

import Chatpage from "./pages/chatpage/Chatpage";
import "./App.css";
// import Login from "./components/login/Login";
import Signin from "./pages/signin/Signin";
import Welcome from "./pages/welcome/Welcome";
import Reset from "./pages/password/reset/Reset";
import NewPassword from "./pages/password/reset/NewPassword";
import Blog from "./pages/blog/Blog";
import ErrorPage from "./components/error/ErrorPage";
import UserList from "./components/UserList/UserList";
import { AuthProvider } from "./contexts/AuthContext";
import { PrivateRoute, ProtectedRoute } from "./components/auth/RouteGuards";
import { SavedDiscoursesProvider } from "./contexts/SavedDiscoursesContext";
import { StudyGroupsProvider } from "./contexts/StudyGroupsContext";
import AddToGroupDialog from "./components/groups/AddToGroupDialog";
import Toaster from "./components/groups/Toaster";
import UsernamePrompt from "./components/groups/UsernamePrompt";
import { ThemeProvider as MTThemeProvider } from "@material-tailwind/react";

const queryClient = new QueryClient();

function App() {
  return (
    <div className="App">
      <QueryClientProvider client={queryClient}>
        <MTThemeProvider>
          <AuthProvider>
            <SavedDiscoursesProvider>
              <StudyGroupsProvider>
                <Routes>
                  {/* auth routes: should redirect to the home if user already authenticated */}
                  <Route element={<ProtectedRoute />}>
                    <Route path="/welcome" element={<Welcome />} />
                    <Route path="/signin" element={<Signin showLogin={true} />} />
                    <Route path="/signup" element={<Signin showLogin={false} />} />
                    <Route path="/password/reset" element={<Reset />} />
                    <Route path="/password/newpassword" element={<NewPassword />} />
                  </Route>

                  <Route index element={<Navigate to="/signin" replace />} />
                  <Route element={<PrivateRoute />}>
                    <Route path="/home" element={<Chatpage />} />
                  </Route>
                  <Route path="/users" element={<UserList />} />
                  <Route path="/blog/:slugId" element={<Blog />} />
                  <Route path="*" element={<ErrorPage />} />
                </Routes>
                {/* Study-group dialogs, shared by every page that can add to a group */}
                <AddToGroupDialog />
                <UsernamePrompt />
                <Toaster />
              </StudyGroupsProvider>
            </SavedDiscoursesProvider>
          </AuthProvider>
        </MTThemeProvider>
      </QueryClientProvider>
    </div>
  );
}

export default App;
