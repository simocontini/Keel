import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The @/ alias of tsconfig.json, used by the components that shadcn adds.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // The JSON report proves the results of the plan for `keel-check evidence`.
    reporters: ["default", ["json", { outputFile: "../../coverage/test-results/web.json" }]],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/app/main.tsx"],
      // One LCOV report at the repository root, with paths relative to it, for `keel-check tests`.
      reporter: ["text-summary", ["lcov", { projectRoot: "../.." }]],
      reportsDirectory: "../../coverage",
    },
  },
});
