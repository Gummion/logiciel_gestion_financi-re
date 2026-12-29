import '@fontsource-variable/figtree';
import './globals.css';
export const metadata = { title: 'Gummion Finances', description: 'Projets, budget, argent et obligations', manifest: '/manifest.webmanifest', appleWebApp: { capable: true, title: 'Finances' }, robots: { index: false, follow: false } };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#0f1115' }] };
export default function Layout({ children }) { return <html lang="fr"><body>{children}</body></html>; }
