// The framework lints itself with its own preset (dogfooding).
import { createConfig } from "./eslint/index.mjs";

// The mistakes of the benchmark are wrong on purpose.
export default createConfig({ ignores: ["test/fixtures/**", "bench/tasks/*/mistakes/**"] });
