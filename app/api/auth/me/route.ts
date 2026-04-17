import { NextResponse } from 'next/server';
import { fileDb } from '@/lib/file-db';
import { getServerSession } from '@/lib/auth';

export async function GET() {
  try {
    const auth = await getServerSession();
    if (!auth) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const account = await fileDb.getAccountById(auth.session.accountId);
    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 401 });
    }

    if (!auth.session.playerId) {
      return NextResponse.json({ account: { username: account.username }, player: null });
    }

    const player = await fileDb.getPlayer(auth.session.playerId);
    return NextResponse.json({ account: { username: account.username }, player });
  } catch (error) {
    console.error('Me error:', error);
    return NextResponse.json({ error: 'Failed to get session' }, { status: 500 });
  }
}
