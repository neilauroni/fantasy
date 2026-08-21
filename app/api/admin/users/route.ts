import { NextResponse } from 'next/server';
import { requireAdministrator, requireServerSession } from '@/lib/auth';
import { handleRouteError } from '@/lib/api';
import { fileDb } from '@/lib/file-db';

export async function GET() {
  try {
    const auth = await requireServerSession();
    requireAdministrator(auth);
    return NextResponse.json(await fileDb.getRegisteredUsers());
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch registered users');
  }
}
