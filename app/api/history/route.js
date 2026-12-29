import { route } from '@/server/auth';
import { history } from '@/server/actions';
export const GET = route(async (req, user) => ({ rows: await history(user) }));
