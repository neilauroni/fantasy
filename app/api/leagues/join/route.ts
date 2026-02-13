import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const { invite_code } = await request.json();

    if (!invite_code || !invite_code.trim()) {
      return NextResponse.json({ error: 'Invite code is required' }, { status: 400 });
    }

    const code = invite_code.trim().toUpperCase();

    if (USE_MOCK_DB) {
      const league = await fileDb.joinLeague(code);
      if (!league) {
        return NextResponse.json({ error: 'Invalid invite code' }, { status: 404 });
      }
      return NextResponse.json(league);
    }

    const result = await sql`
      SELECT id, name, invite_code, created_at
      FROM leagues
      WHERE invite_code = ${code}
    `;

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Invalid invite code' }, { status: 404 });
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error joining league:', error);
    return NextResponse.json({ error: 'Failed to join league' }, { status: 500 });
  }
}
