import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/main.ts"],
  format: ["esm"],
  platform: "node",
  target: "node20",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // Workspace packages ship TypeScript source, so they're bundled in;
  // npm dependencies stay external and are installed in the image.
  noExternal: [/^@owalter\//],
  // Dev-only: main.ts imports it lazily when no MONGODB_URI is set.
  external: ["mongodb-memory-server"],
});
