import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';

function commitHash(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}

export default defineConfig({
  // GitHub Pages serves the site from /math-facts/.
  base: '/math-facts/',
  define: {
    __BUILD_VERSION__: JSON.stringify(commitHash()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    // Tablet Chrome is the target; keep some room for older tablets.
    target: ['es2020', 'chrome80', 'safari14'],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
