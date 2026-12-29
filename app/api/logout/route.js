import { route, closeSession } from '@/server/auth';
export const POST = route(async () => { await closeSession(); }, { open: true, write: true });
