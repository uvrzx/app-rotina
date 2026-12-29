import { defineConfig } from '@playwright/test';

export default defineConfig({ testDir: 'tests/e2e', timeout: 40_000, workers: 3, fullyParallel: true, reporter: 'list', use: { actionTimeout: 8000 } });
