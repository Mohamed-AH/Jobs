// Builds the clickable preview into preview/dist: the real site code running
// in the browser with sample data. Run: npm run preview:build
import { build } from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('preview/dist', { recursive: true });
await build({
  entryPoints: ['preview/main.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  outfile: 'preview/dist/preview.js',
  loader: { '.sql': 'text' },
  // The AI reader isn't used in the preview (no API key), so leave the SDK out.
  alias: { '@anthropic-ai/sdk': './preview/no-sdk.js' },
  external: ['fs', 'path', 'crypto', 'node:fs', 'node:path', 'node:crypto'],
  legalComments: 'none',
  minify: true,
  charset: 'utf8',
  logLevel: 'info'
});
copyFileSync('preview/index.html', 'preview/dist/index.html');
copyFileSync('public/styles.css', 'preview/dist/styles.css');
copyFileSync('public/app.js', 'preview/dist/app.js');
console.log('Preview ready in preview/dist');
