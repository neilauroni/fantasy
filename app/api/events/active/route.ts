import { NextResponse } from 'next/server';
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
      // Check for currently active event
      const activeEvent = await fileDb.getActiveEvent(lid);
      if (activeEvent) {
        const endTime = new Date(activeEvent.started_at).getTime() + activeEvent.duration_ms;
        const remaining_ms = endTime - Date.now();
        return NextResponse.json({ ...activeEvent, remaining_ms });
      }

      return NextResponse.json(null);
    }

    // Postgres path (placeholder for production)
    return NextResponse.json(null);
  } catch (error) {
    console.error('Error checking active event:', error);
    return NextResponse.json({ error: 'Failed to check events' }, { status: 500 });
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
      // Check if there's already an active event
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

    return NextResponse.json({ error: 'Not implemented for Postgres' }, { status: 501 });
  } catch (error) {
    console.error('Error triggering event:', error);
    return NextResponse.json({ error: 'Failed to trigger event' }, { status: 500 });
  }
}
