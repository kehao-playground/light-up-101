import fs from 'node:fs';
import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
// 沒有自備舞曲時，用附的替代曲
const score = new URL('./page/score.js', import.meta.url);
if (!fs.existsSync(score)) fs.copyFileSync(new URL('./page/score.sample.js', import.meta.url), score);
// 入口 index.html 由 page/index.html 產生（改路徑），three.js 直接打包，不需要 importmap 與 CDN preload
const src = fs.readFileSync(new URL('./page/index.html', import.meta.url), 'utf8')
  .replace(/<script type="importmap">.*?<\/script>\n?/s, '').replace(/<link rel="modulepreload"[^>]*>/g, '')
  .replace('href="fonts.css"', 'href="/page/fonts.css"').replace('src="./main.js"', 'src="/page/main.js"');
fs.writeFileSync(new URL('./index.html', import.meta.url), src);
export default defineConfig({ plugins: [cloudflare()], publicDir: 'public', build: { target: 'es2022' } });
