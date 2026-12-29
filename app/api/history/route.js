import { route } from '@/server/auth';
import { history } from '@/server/actions';
export const GET = route(async (req, user) => { const p = new URL(req.url).searchParams; return history(user, { row: p.get('row'), tbl: p.get('tbl'), before: p.get('before'), limit: p.get('limit') }); });
