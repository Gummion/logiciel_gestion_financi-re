import { route } from '@/server/auth';
import { act } from '@/server/actions';
export const POST = route(async (req, user) => { const { action, payload } = await req.json(); return (await act(user, action, payload)) || { ok: true }; }, { write: true });
