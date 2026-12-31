// Le lecteur de PDF tourne dans le navigateur : ses fichiers sont servis par le site lui-même.
import { cpSync, mkdirSync } from 'node:fs';
const from = new URL('../node_modules/pdfjs-dist/', import.meta.url), to = new URL('../public/pdf/', import.meta.url);
mkdirSync(to, { recursive: true }); cpSync(new URL('build/pdf.worker.min.mjs', from), new URL('worker.mjs', to)); cpSync(new URL('wasm/', from), new URL('wasm/', to), { recursive: true });
