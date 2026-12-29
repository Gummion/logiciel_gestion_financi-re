import { route } from '@/server/auth';
import { stateFor } from '@/server/state';
export const GET = route((req, user) => stateFor(user));
