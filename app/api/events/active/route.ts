import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leagueId = searchParams.get('leagueId');

    if (!leagueId) {
      return NextResponse.json({ error: 'leagueId required' }, { status: 400 });
    }

    const lid = parseInt(leagueId);

    if (USE_MOCK_DB) {
      const activeEvent = await fileDb.getActiveEvent(lid);
      if (activeEvent) {
        const endTime = new Date(activeEvent.started_at).getTime() + activeEvent.duration_ms;
        const remaining_ms = endTime - Date.now();
        return NextResponse.json({ ...activeEvent, remaining_ms });
      }
      return NextResponse.json(null);
    }

    // Postgres: find active event where started_at + duration_ms > now
    const result = await sql`
      SELECT id, league_id, started_at, duration_ms, multiplier
      FROM events
      WHERE league_id = ${lid}
        AND started_at + (duration_ms || ' milliseconds')::interval > NOW()
      ORDER BY started_at DESC
      LIMIT 1
    `;

    if (result.rows.length > 0) {
      const event = result.rows[0];
      const endTime = new Date(event.started_at).getTime() + event.duration_ms;
      const remaining_ms = endTime - Date.now();
      return NextResponse.json({ ...event, remaining_ms });
    }

    return NextResponse.json(null);
  } catch (error) {
    console.error('Error checking active event:', error);
    return NextResponse.json(null);
  }
}

// Manual trigger (used by admin console)
export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const leagueId = searchParams.get('leagueId');

    if (!leagueId) {
      return NextResponse.json({ error: 'leagueId required' }, { status: 400 });
    }

    const lid = parseInt(leagueId);

    if (USE_MOCK_DB) {
      const activeEvent = await fileDb.getActiveEvent(lid);
      if (activeEvent) {
        const endTime = new Date(activeEvent.started_at).getTime() + activeEvent.duration_ms;
        const remaining_ms = endTime - Date.now();
        return NextResponse.json({ ...activeEvent, remaining_ms, already_active: true });
      }

      const event = await fileDb.createEvent(lid);
      const endTime = new Date(event.started_at).getTime() + event.duration_ms;
      const remaining_ms = endTime - Date.now();
      return NextResponse.json({ ...event, remaining_ms }, { status: 201 });
    }

    // Postgres: check for existing active event
    const existing = await sql`
      SELECT id, league_id, started_at, duration_ms, multiplier
      FROM events
      WHERE league_id = ${lid}
        AND started_at + (duration_ms || ' milliseconds')::interval > NOW()
      LIMIT 1
    `;

    if (existing.rows.length > 0) {
      const event = existing.rows[0];
      const endTime = new Date(event.started_at).getTime() + event.duration_ms;
      const remaining_ms = endTime - Date.now();
      return NextResponse.json({ ...event, remaining_ms, already_active: true });
    }

    // Create new event (10 min, 2x multiplier)
    const result = await sql`
      INSERT INTO events (league_id, duration_ms, multiplier)
      VALUES (${lid}, 600000, 2)
      RETURNING id, league_id, started_at, duration_ms, multiplier
    `;

    const event = result.rows[0];
    const endTime = new Date(event.started_at).getTime() + event.duration_ms;
    const remaining_ms = endTime - Date.now();

    return NextResponse.json({ ...event, remaining_ms }, { status: 201 });
  } catch (error) {
    console.error('Error triggering event:', error);
    return NextResponse.json({ error: 'Failed to trigger event' }, { status: 500 });
  }
}
