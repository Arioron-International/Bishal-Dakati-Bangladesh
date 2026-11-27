import { defineConfig } from "vitest/config";

export default defineConfig({
  server: { port: 5173 },
  build: { target: "es2022", sourcemap: true },
  // lets tests import the Blender GLBs (the game itself fetches them from public/)
  assetsInclude: ["**/*.glb"],
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
