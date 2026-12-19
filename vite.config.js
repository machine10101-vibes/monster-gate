import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as viteBuild, defineConfig } from 'vite';

/** Default '/' for the custom domain. Pass VITE_BASE=/monster-gate/ for a project-pages path build. */
export function publicBase(env = process.env) {
  const raw = env.VITE_BASE;
  if (raw == null || String(raw).trim() === '') return '/';
  const v = String(raw).trim();
  return v.endsWith('/') ? v : `${v}/`;
}

/**
 * Production tag for title / character-select / Settings.
 * `VITE_BUILD_ID` wins. A gh-pages checkout stamps `origin/main`, not the
 * deploy branch SHA (or a stale working-tree HEAD).
 */
/** Build-time World 1 URL. `MG_WORLD_URL` wins, then `VITE_MMO_URL`. Empty on public Pages. */
export function resolveMmoUrl(env = process.env) {
  const mg = String(env?.MG_WORLD_URL ?? '').trim();
  if (mg) return mg;
  return String(env?.VITE_MMO_URL ?? '').trim();
}

/** Publishable project URL + anon key. Env wins; else public/supabase.json. Never a service-role key. */
export function resolveSupabaseConfig(env = process.env, { readFile, filePath } = {}) {
  let url = String(env?.VITE_SUPABASE_URL ?? '').trim().replace(/\/$/, '');
  let key = String(env?.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !key) {
    try {
      const path = filePath || join(dirname(fileURLToPath(import.meta.url)), 'public', 'supabase.json');
      const raw = (readFile || readFileSync)(path, 'utf8');
      const json = JSON.parse(raw);
      if (!url) url = String(json.url || '').trim().replace(/\/$/, '');
      if (!key) key = String(json.key || json.anonKey || '').trim();
    } catch {
      /* Pages without a file stay empty unless env is set */
    }
  }
  if (/service_role/i.test(key)) key = '';
  return { url, key };
}

/** Keep the on-screen tag at 7 hex chars even if a workflow stamps the full SHA. */
export function shortenBuildId(id) {
  const s = String(id ?? '').trim();
  if (/^[0-9a-f]{8,40}$/i.test(s)) return s.slice(0, 7).toLowerCase();
  return s;
}

export function resolveBuildId({ env = process.env, branch = '', headSha = '', mainSha = '' } = {}) {
  const raw = env?.VITE_BUILD_ID;
  if (raw != null && String(raw).trim() !== '') return shortenBuildId(raw);
  if (String(branch) === 'gh-pages' && mainSha) return shortenBuildId(mainSha) || 'dev';
  return shortenBuildId(headSha) || 'dev';
}

function git(cmd) {
  return execSync(cmd, { encoding: 'utf8' }).trim();
}

function shortSha() {
  try {
    const branch = git('git rev-parse --abbrev-ref HEAD');
    const headSha = git('git rev-parse --short HEAD');
    let mainSha = '';
    try {
      mainSha = git('git rev-parse --short origin/main');
    } catch {
      mainSha = '';
    }
    return resolveBuildId({ env: process.env, branch, headSha, mainSha });
  } catch {
    return 'dev';
  }
}

const rootDir = dirname(fileURLToPath(import.meta.url));
const supabase = resolveSupabaseConfig();
const BUILD_STAMP = shortSha();

/** Stamp only the meta token. Never replaceAll: the boot guard also mentioned __MG_BUILD__. */
export function stampIndexHtml(html, stamp) {
  const id = String(stamp || 'dev');
  return String(html).replace('content="__MG_BUILD__"', `content="${id}"`);
}

function versionJsonPlugin(id) {
  const stamp = String(id || 'dev');
  return {
    name: 'mg-version-json',
    transformIndexHtml(html) {
      return stampIndexHtml(html, stamp);
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: `${JSON.stringify({ build: stamp })}\n` });
    },
  };
}

const DEFINE = {
  'import.meta.env.VITE_BUILD_ID': JSON.stringify(shortSha()),
  'import.meta.env.VITE_MMO_URL': JSON.stringify(resolveMmoUrl()),
  'import.meta.env.VITE_WORLD_URL': JSON.stringify(resolveMmoUrl()),
  'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabase.url),
  'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabase.key),
};

/** The landing's plain-script copy, at a fixed address: see landingClassicPlugin. */
export const LANDING_CLASSIC_FILE = 'landing-classic.js';

/**
 * The landing page's own script (src/site/boot.js) a second time, as one plain script with no imports, at
 * /landing-classic.js. The page's guard (index.html) loads it when the module script will not start: on one
 * iPad a module file of the current build was refused on every load, so the page never began. One file, no
 * module loading, no hashed name. The page's stylesheets are already linked, so the styles are left out here.
 */
function landingClassicPlugin() {
  let building = false;
  return {
    name: 'mg-landing-classic',
    apply: 'build',
    configResolved(config) { building = config.command === 'build'; },
    async generateBundle() {
      if (!building) return;
      const result = await viteBuild({
        configFile: false,
        root: rootDir,
        logLevel: 'warn',
        define: DEFINE,
        publicDir: false,
        plugins: [{
          name: 'mg-landing-classic-no-styles',
          enforce: 'pre',
          resolveId(id) { return /\.css$/.test(id) ? '\0mg-no-style' : null; },
          load(id) { return id === '\0mg-no-style' ? 'export default "";' : null; },
        }],
        build: {
          write: false,
          target: 'es2018',
          modulePreload: false,
          rollupOptions: {
            input: resolve(rootDir, 'src/site/boot.js'),
            output: { format: 'iife', entryFileNames: LANDING_CLASSIC_FILE, inlineDynamicImports: true },
          },
        },
      });
      const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) => r.output || []);
      const chunk = outputs.find((o) => o.type === 'chunk' && o.isEntry);
      if (!chunk) throw new Error('landing-classic: no script was built');
      if (/\bimport\s*\(|\bimport\.meta\b|^\s*(import|export)\s/m.test(chunk.code)) {
        throw new Error('landing-classic: the plain script must not use module syntax');
      }
      this.emitFile({ type: 'asset', fileName: LANDING_CLASSIC_FILE, source: chunk.code });
    },
  };
}

/**
 * The landing page links no module preloads: its three small scripts load from the entry script alone. A failed
 * preload was the first thing an iPad reported, and a preload is only a hint. The game page keeps its preloads.
 */
export function landingPreloads(deps, hostId, hostType) {
  if (hostType === 'html' && /(^|\/)index\.html$/.test(String(hostId)) && !/(^|\/)(play|reset-password|support-admin)\/index\.html$/.test(String(hostId))) return [];
  return deps;
}

/**
 * The bundler's shared helper file. Its name never changed between builds, and it was the file the iPad kept
 * refusing; `base` gives it a new address once (and a name without "runtime").
 */
export function chunkFileName(chunk) {
  return chunk?.name === 'rolldown-runtime' ? 'assets/base-[hash].js' : 'assets/[name]-[hash].js';
}

export default defineConfig({
  base: publicBase(),
  plugins: [versionJsonPlugin(BUILD_STAMP), landingClassicPlugin()],
  define: DEFINE,
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    modulePreload: { resolveDependencies: (filename, deps, { hostId, hostType }) => landingPreloads(deps, hostId, hostType) },
    rollupOptions: {
      output: { chunkFileNames: chunkFileName },
      // Extra HTML entries are copied to gh-pages and go live on
      // monstergate.online. Do not add tester preview pages here.
      input: [
        resolve(rootDir, 'index.html'),
        resolve(rootDir, 'play/index.html'),
        resolve(rootDir, 'admin.html'),
        resolve(rootDir, 'reset-password/index.html'),
        resolve(rootDir, 'support-admin/index.html'),
      ],
    },
  },
  server: { port: 5173 },
});
