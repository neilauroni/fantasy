import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { fileDb } from '@/lib/file-db';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('session')?.value;
    if (token) {
      await fileDb.deleteSession(token);
      cookieStore.delete('session');
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json({ error: 'Logout failed' }, { status: 500 });
  }
}
