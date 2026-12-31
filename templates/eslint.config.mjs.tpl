import { createConfig } from "@keel/ai-framework/eslint";

export default createConfig({
  typed: true,
  tsconfigRootDir: import.meta.dirname,
  // ignores: ["apps/web/src/legacy/**"],   // only with an ADR
  // layerOptions: { dataAccessModules: ["drizzle-orm", "pg"] },
});
