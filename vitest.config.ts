import { defineConfig } from 'vitest/config';

// The long bot runs share the processor, so a test that takes 2 s alone can take 10 in the full suite
export default defineConfig({ test: { testTimeout: 30_000 } });
