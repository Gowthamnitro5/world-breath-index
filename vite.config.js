import { defineConfig } from "vite";

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/; local dev stays at /.
  base: process.env.BASE_PATH ?? "/",
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
});
