import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles/index.css";
import axios from "axios";
import { auth } from "../firebase";

// The backend identifies the user from a verified Firebase ID token, never from a
// userID in the URL, so attach the signed-in user's token to every API request.
// authStateReady() waits for Firebase to restore a session after a page reload.
axios.interceptors.request.use(async (config) => {
  await auth.authStateReady();
  const token = await auth.currentUser?.getIdToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
