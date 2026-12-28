import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.resolve(rootDir, 'dist-offline');
const publicOut = path.resolve(rootDir, 'public/CoolWorks_Series_XF_Standalone.html');
const logoPath = path.resolve(rootDir, 'public/assets/aistudio/Logo_MST_pastinempel_a9ae50c6.webp');

async function main() {
  fs.rmSync(outDir, { recursive: true, force: true });

  await build({
    root: rootDir,
    configFile: false,
    publicDir: false,
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: { '@': rootDir },
    },
    build: {
      outDir,
      emptyOutDir: true,
      target: 'es2020',
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          format: 'iife',
          name: 'CoolWorksApp',
          inlineDynamicImports: true,
          entryFileNames: 'assets/app.js',
          assetFileNames: 'assets/[name][extname]',
        },
      },
    },
  });

  let html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');

  // Inline all emitted CSS assets
  const assetsDir = path.join(outDir, 'assets');
  const files = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];

  const cssFiles = files.filter((f) => f.endsWith('.css'));
  let combinedCss = '';
  for (const f of cssFiles) {
    combinedCss += fs.readFileSync(path.join(assetsDir, f), 'utf8') + '\n';
  }

  // Inline emitted JS bundle
  const jsFile = files.find((f) => f === 'app.js') || files.find((f) => f.endsWith('.js'));
  if (!jsFile) {
    throw new Error('Could not find compiled JS bundle in dist-offline/assets');
  }
  const jsCode = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

  // Remove external stylesheet links & module script tags emitted by Vite
  html = html.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi, '');
  html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*>/gi, '');
  html = html.replace(/<script\b[^>]*src=["'][^"']*["'][^>]*><\/script>/gi, '');

  // Embed MST watermark logo as inline base64 data URL (zero HTTP/CORS when opened via file://)
  let wmBoot = '';
  if (fs.existsSync(logoPath)) {
    const b64 = fs.readFileSync(logoPath).toString('base64');
    wmBoot = `window.__MST_WATERMARK_DATA_URL__="data:image/webp;base64,${b64}";`;
  }

  const headInject =
    `<script>window.__COOLWORKS_STANDALONE__=true;${wmBoot}</script>\n` +
    (combinedCss ? `<style>${combinedCss.replace(/<\/style/gi, '<\\/style')}</style>\n` : '');

  html = html.replace('</head>', () => `${headInject}</head>`);

  // Append classic inline IIFE script right before </body> so file:// runs seamlessly in all browsers
  const safeJs = jsCode.replace(/<\/script/gi, '<\\/script');
  html = html.replace('</body>', () => `<script>${safeJs}</script>\n</body>`);

  fs.mkdirSync(path.dirname(publicOut), { recursive: true });
  fs.writeFileSync(publicOut, html, 'utf8');
  fs.rmSync(outDir, { recursive: true, force: true });

  const sizeMb = (fs.statSync(publicOut).size / (1024 * 1024)).toFixed(2);
  console.log(`Standalone offline HTML built: ${publicOut} (${sizeMb} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
