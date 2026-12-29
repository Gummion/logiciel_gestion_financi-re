# Gummion Finances

Application Next.js et PostgreSQL (Neon) : projets, budgets, argent, obligations, comptabilité SCF.

## Installer

1. Créer une base vide : `npm run build` installe `db/schema.sql` et `db/seed.sql` au premier lancement.
2. Variables : `DATABASE_URL` (obligatoire), `CRON_SECRET`, `RESEND_API_KEY` et `MAIL_FROM` (rappels par email, facultatifs).
3. `npm install && npm run build && npm start`

Le premier propriétaire est créé par un lien d'invitation à usage unique : une ligne `role = 'owner'` dans `invites`, avec le SHA-256 du jeton, puis `/invitation#jeton`.

## Organisation

- `lib/core.js` : grand livre, impôts, échéances, prévisions, lecture des phrases. Fonctions pures.
- `lib/projects.js`, `lib/alerts.js`, `lib/docs.js` : projets, alertes, documents Excel, PDF et CSV.
- `server/state.js` : ce que chaque rôle peut voir. `server/actions.js` : ce qu'il peut modifier.
- `db/schema.sql` : les périodes validées et l'historique sont verrouillés par la base elle-même.

Tests : `node tests/core.test.mjs`
