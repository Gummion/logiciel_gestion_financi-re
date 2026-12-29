import { timingSafeEqual } from 'node:crypto';
import { digest } from '@/server/mail';
export async function GET(req) { const k = process.env.CRON_SECRET || '', a = Buffer.from(req.headers.get('authorization') || ''), b = Buffer.from('Bearer ' + k); if (!k || a.length !== b.length || !timingSafeEqual(a, b)) return new Response('Refusé', { status: 401 }); try { return Response.json(await digest()); } catch (e) { console.error(e); return new Response('Erreur', { status: 500 }); } }
