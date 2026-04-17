import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { USE_MOCK_DB } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const { player_id, drink_type } = await request.json();

    if (!player_id || !drink_type) {
      return NextResponse.json(
        { error: 'Player ID and drink type required' },
        { status: 400 }
      );
    }

    const pointsMap: Record<string, number> = {
      beer: 1,
      wine: 2,
      shot: 3,
    };

    const basePoints = pointsMap[drink_type];

    if (!basePoints) {
      return NextResponse.json(
        { error: 'Invalid drink type. Must be beer, wine, or shot' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      // Check for active happy hour event to apply multiplier
      let points = basePoints;
      let multiplier = 1;
      const leagueId = await fileDb.getPlayerLeagueId(parseInt(player_id));
      if (leagueId) {
        const activeEvent = await fileDb.getActiveEvent(leagueId);
        if (activeEvent) {
          multiplier = activeEvent.multiplier;
          points = basePoints * multiplier;
        }
      }

      const drink = await fileDb.addDrink(parseInt(player_id), drink_type, points);
      return NextResponse.json({ ...drink, multiplier }, { status: 201 });
    }

    // Check for active happy hour event in the player's league
    let points = basePoints;
    let multiplier = 1;

    const playerResult = await sql`
      SELECT t.league_id FROM players p
      JOIN teams t ON p.team_id = t.id
      WHERE p.id = ${player_id}
    `;

    if (playerResult.rows.length > 0 && playerResult.rows[0].league_id) {
      const leagueId = playerResult.rows[0].league_id;
      const eventResult = await sql`
        SELECT multiplier FROM events
        WHERE league_id = ${leagueId}
          AND started_at + (duration_ms || ' milliseconds')::interval > NOW()
        LIMIT 1
      `;
      if (eventResult.rows.length > 0) {
        multiplier = eventResult.rows[0].multiplier;
        points = basePoints * multiplier;
      }
    }

    const result = await sql`
      INSERT INTO drinks (player_id, drink_type, points)
      VALUES (${player_id}, ${drink_type}, ${points})
      RETURNING id, player_id, drink_type, points, timestamp
    `;

    return NextResponse.json({ ...result.rows[0], multiplier }, { status: 201 });
  } catch (error) {
    console.error('Error adding drink:', error);
    return NextResponse.json({ error: 'Failed to add drink' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const drinkId = searchParams.get('id');

    if (!drinkId) {
      return NextResponse.json(
        { error: 'Drink ID required' },
        { status: 400 }
      );
    }

    if (USE_MOCK_DB) {
      const result = await fileDb.deleteDrink(parseInt(drinkId));
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    await sql`DELETE FROM drinks WHERE id = ${drinkId}`;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting drink:', error);
    return NextResponse.json({ error: 'Failed to delete drink' }, { status: 500 });
  }
}
