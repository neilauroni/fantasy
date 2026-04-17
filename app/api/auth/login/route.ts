import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();

    if (!username?.trim() || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 });
    }

    const account = await fileDb.findAccountByUsername(username.trim());
    if (!account) {
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, account.password_hash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
    }

    const players = await fileDb.getPlayersByAccountId(account.id);

    const cookieStore = await cookies();

    if (players.length === 0) {
      // Registered but never completed onboarding
      const token = await fileDb.createSession(account.id, null);
      cookieStore.set('session', token, {
        httpOnly: true,
        sameSite: 'strict',
        maxAge: 60 * 60 * 24 * 30,
        path: '/',
      });
      return NextResponse.json({ needsOnboarding: true });
    }

    if (players.length === 1) {
      const token = await fileDb.createSession(account.id, players[0].id);
      cookieStore.set('session', token, {
        httpOnly: true,
        sameSite: 'strict',
        maxAge: 60 * 60 * 24 * 30,
        path: '/',
      });
      return NextResponse.json({ redirect: '/dashboard' });
    }

    // Multiple leagues — let user pick
    const token = await fileDb.createSession(account.id, null);
    cookieStore.set('session', token, {
      httpOnly: true,
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 30,
      path: '/',
    });
    return NextResponse.json({ players });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
