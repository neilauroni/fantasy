import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/auth';
import { handleRouteError } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function POST() {
  try {
    const token = (await cookies()).get('session')?.value;
    if (token) await fileDb.deleteSession(token);
    await clearSessionCookie();
    return NextResponse.json({ success: true });
  } catch (error) {
    await clearSessionCookie();
    return handleRouteError(error, 'Logout failed');
  }
}
