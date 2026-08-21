import { NextResponse } from 'next/server';
import { buildAuthState, requireServerSession } from '@/lib/auth';
import { handleRouteError } from '@/lib/api';

export async function GET() {
  try {
    const auth = await requireServerSession();
    return NextResponse.json(await buildAuthState(auth));
  } catch (error) {
    return handleRouteError(error, 'Failed to get session');
  }
}
