import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

// The panel UI tests run in happy-dom (per-file `@vitest-environment` docblock) and need the Solid
// transform; every other test is plain Node.
export default defineConfig({
  plugins: [solid()],
  resolve: { conditions: ["browser"] },
  test: { include: ["test/**/*.test.ts", "src/panel-ui/test/**/*.test.{ts,tsx}"], testTimeout: 30000 },
});
