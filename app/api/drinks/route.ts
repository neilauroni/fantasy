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

    const result = await sql`
      INSERT INTO drinks (player_id, drink_type, points)
      VALUES (${player_id}, ${drink_type}, ${basePoints})
      RETURNING id, player_id, drink_type, points, timestamp
    `;

    return NextResponse.json(result.rows[0], { status: 201 });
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
