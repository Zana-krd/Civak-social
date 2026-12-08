// /join/CODE  ->  /?invite=CODE  (the home page opens registration for a valid invite code)
import { NextResponse } from 'next/server';

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const clean = String(code || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
  const url = new URL('/', req.url);
  if (clean) url.searchParams.set('invite', clean);
  const ref = (new URL(req.url).searchParams.get('ref') || '').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40);
  if (ref) url.searchParams.set('ref', ref);
  return NextResponse.redirect(url);
}
