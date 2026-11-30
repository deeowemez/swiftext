import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  // Absolute asset paths, so reloading a deep link such as /edit/12 still finds them.
  base: "/",
  plugins: [react()],
  optimizeDeps: {
    exclude: ["pdfjs-dist"],
  },
  // Production builds drop debug logging but keep warnings and errors.
  esbuild: mode === "production" ? { pure: ["console.log", "console.debug", "console.info"] } : {},
  build: {
    // pdf.js and Quill are large on their own; they're already split into the
    // lazily loaded editor chunk.
    chunkSizeWarningLimit: 900,
  },
}));
