import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react-swc';

const versionOf = (name: string) => JSON.parse(readFileSync(path.resolve(import.meta.dirname, 'node_modules', name, 'package.json'), 'utf8')).version;

/**
 * Content Security Policy of the built site. The browser runs code only from here and from the services named below,
 * so injected code cannot run, and cannot send health data anywhere else. The rules a page cannot set for itself
 * are in vercel.json.
 */
function contentSecurityPolicy(ownServices: string[]): Plugin {
  const video = 'https://8x8.vc';
  // tesseract.js reads a photo in the browser when the server cannot. Exactly these versions, not all of the CDN.
  const cdn = 'https://cdn.jsdelivr.net/npm';
  const reader = ['tesseract.js', 'tesseract.js-core'].map((name) => `${cdn}/${name}@v${versionOf(name)}/`);

  const rules = (inlineScripts: string[]) => ({
    'default-src': ["'self'"],
    'script-src': ["'self'", ...inlineScripts, "'wasm-unsafe-eval'", 'https://apis.google.com', video, ...reader],
    'worker-src': ["'self'", 'blob:'],
    'style-src': ["'self'", "'unsafe-inline'"],
    'font-src': ["'self'", 'data:'],
    'img-src': ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://*.googleusercontent.com'],
    // The last two are Google sign-in
    'connect-src': ["'self'", 'data:', ...ownServices, `${cdn}/@tesseract.js-data/`, 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'],
    'frame-src': [video, 'https://*.firebaseapp.com'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  });

  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // The small script in index.html is allowed by its fingerprint. Browsers read Windows line ends as \n.
        const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash('sha256').update(code.replace(/\r\n/g, '\n')).digest('base64')}'`);
        const content = Object.entries(rules(inline)).map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ');
        return html.replace('<meta charset="UTF-8" />', `$&\n    <meta http-equiv="Content-Security-Policy" content="${content}" />`);
      },
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname);
  const services = { VITE_API_URL: 'http://localhost:5086', VITE_ML_API_URL: 'http://localhost:5000' };
  // Without them the website on Vercel would look for the servers on the visitor's own computer
  const missing = Object.keys(services).filter((name) => !env[name]?.startsWith('https://'));
  if (process.env.VERCEL && missing.length) throw new Error(`Set ${missing.join(' and ')} to an https address in Vercel (Settings -> Environment Variables)`);
  return {
    server: { port: 8080 }, // reached from this computer only
    plugins: [react(), contentSecurityPolicy(Object.entries(services).map(([name, local]) => new URL(env[name] || local).origin))],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  };
});
