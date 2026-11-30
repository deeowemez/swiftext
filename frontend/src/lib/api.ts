import axios, { AxiosError, AxiosProgressEvent } from "axios";
import { auth } from "./firebase";
import type { AppUser, CommentedHighlight, FileInfo, Profile } from "./types";

// One axios instance for the backend. Every request carries the signed-in user's
// Firebase ID token; the backend never trusts a user ID sent by the client.
export const http = axios.create({ baseURL: import.meta.env.VITE_BACKEND_URL });

http.interceptors.request.use(async (config) => {
  await auth.authStateReady();
  const token = await auth.currentUser?.getIdToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_UPLOAD_TYPES =
  ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Client-side check before uploading; the server checks the file's bytes again.
export const checkUpload = (file: File): string | null => {
  const name = file.name.toLowerCase();
  if (!name.endsWith(".pdf") && !name.endsWith(".docx")) {
    return "Only PDF and Word (.docx) files can be uploaded.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "Files can be at most 10 MB.";
  }
  return null;
};

// A readable message from an API error, for showing to the user.
export const errorMessage = (err: unknown, fallback = "Something went wrong."): string => {
  if (err instanceof AxiosError) {
    const data = err.response?.data as { error?: string } | undefined;
    if (data && typeof data.error === "string") return data.error;
    if (err.response?.status === 413) return "That file is too large.";
    if (!err.response) return "Can't reach the server. Check your connection.";
  }
  return fallback;
};

export const isStatus = (err: unknown, status: number) =>
  err instanceof AxiosError && err.response?.status === status;

export const api = {
  getMe: async () => (await http.get<AppUser>("/api/me")).data,
  updateMe: async (username: string) => (await http.put<AppUser>("/api/me", { username })).data,

  listFiles: async () => (await http.get<FileInfo[]>("/api/files")).data,
  uploadFile: async (file: File, onProgress?: (fraction: number) => void) => {
    const form = new FormData();
    form.append("file", file);
    const res = await http.post<FileInfo>("/api/files", form, {
      onUploadProgress: (e: AxiosProgressEvent) => {
        if (onProgress && e.total) onProgress(e.loaded / e.total);
      },
    });
    return res.data;
  },
  getFileContent: async (id: number | string) =>
    (await http.get<Blob>(`/api/files/${id}/content`, { responseType: "blob" })).data,
  updateFile: async (id: number, changes: { filename?: string; tag?: string | null }) =>
    (await http.patch<FileInfo>(`/api/files/${id}`, changes)).data,
  deleteFile: async (id: number) => {
    await http.delete(`/api/files/${id}`);
  },

  getHighlights: async (id: number | string) =>
    (
      await http.get<{ highlights: CommentedHighlight[]; updatedAt: string | null }>(
        `/api/files/${id}/highlights`,
      )
    ).data,
  saveHighlights: async (id: number | string, highlights: CommentedHighlight[]) =>
    (
      await http.put<{ updatedAt: string }>(`/api/files/${id}/highlights`, {
        highlights,
      })
    ).data,

  getProfiles: async () => (await http.get<{ profiles: Profile[] }>("/api/profile")).data.profiles,
  saveProfiles: async (profiles: Profile[]) =>
    (await http.put<{ profiles: Profile[] }>("/api/profile", { profiles })).data.profiles,

  exportPdf: async (docx: Blob, filename: string) => {
    const form = new FormData();
    form.append("file", docx, `${filename}.docx`);
    form.append("filename", filename);
    const res = await http.post<Blob>("/api/export/pdf", form, {
      responseType: "blob",
    });
    return res.data;
  },
};
