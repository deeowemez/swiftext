import type { Content, Highlight } from "react-pdf-highlighter-extended";

export interface AppUser {
  userID: string;
  username: string;
  email: string;
}

export interface FileInfo {
  id: number;
  filename: string;
  tag: string | null;
  pageCount: number | null;
  sizeBytes: number | null;
  createdAt: string;
  lastModified: string;
}

export type ProfileFont = "serif" | "sans-serif" | "monospace";
export type ProfileList = "" | "bullet" | "ordered" | "check";
export type ProfileAlign = "left" | "center" | "right" | "justify";
export type ProfileSize = "small" | "normal" | "large" | "huge";

// One colour in the user's palette and the formatting it maps to in the outline.
export interface Profile {
  configID: string;
  label: string;
  configColor: string;
  color: string;
  background: string;
  font: ProfileFont;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  header: number; // 0 = none
  list: ProfileList;
  indent: number;
  align: ProfileAlign;
  size: ProfileSize;
}

export const MAX_PROFILES = 15;

export interface CommentedHighlight extends Highlight {
  content: Content;
  comment?: string;
  color: string;
  configID: string;
  profileID: string;
}

export const newProfile = (): Profile => ({
  configID: `config-${crypto.randomUUID()}`,
  label: "",
  configColor: "#ffd166",
  color: "#000000",
  background: "",
  font: "serif",
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  header: 0,
  list: "",
  indent: 0,
  align: "left",
  size: "normal",
});
