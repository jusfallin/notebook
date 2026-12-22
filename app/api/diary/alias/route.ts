import type { NextRequest } from 'next/server';
import { checkLogin, fail, headers } from '../../../../lib/access';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export function GET(req: NextRequest) {
  try {
    const login = checkLogin(req, 'alias');
    return login instanceof Response ? login : Response.json({ box: login.box }, { headers });
  } catch {
    return fail(503);
  }
}
