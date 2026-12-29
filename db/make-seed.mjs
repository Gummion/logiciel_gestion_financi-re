// Produit db/002-depart.sql (catégories et réglages de départ, sans donnée personnelle)
import { writeFileSync } from 'node:fs';
import { DEFAULT_CATS } from '../lib/core.js';
export const s = v => v == null ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : typeof v === 'object' ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb` : `'${String(v).replace(/'/g, "''")}'`;
export const ins = (t, cols, rows) => `insert into ${t} (${cols.join(', ')}) values\n${rows.map(r => '  (' + r.map(s).join(', ') + ')').join(',\n')};\n`;
writeFileSync('db/002-depart.sql', ins('categories', ['id', 'acc', 'label', 'dir', 'grp', 'kw', 'pos'], DEFAULT_CATS.map((c, i) => [c.id, c.acc, c.label, c.dir, c.group, c.kw.join(' '), i])) + `insert into settings (key, value) values ('rules', '{}'), ('fields', '[]'), ('templates', '[]'), ('splitKeys', '[]'), ('approval', '0'), ('startYear', '2024');\n`);
