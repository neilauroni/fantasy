import { NextResponse } from 'next/server';
import { requireActivePlayer, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, optionalUuid, positiveInteger, readJsonObject } from '@/lib/api';
import { isDrinkType } from '@/lib/constants';
import { fileDb } from '@/lib/file-db';

export async function POST(request: Request) {
  try {
    const auth = await requireServerSession();
    const player = await requireActivePlayer(auth);
    const body = await readJsonObject(request);
    const requestId = optionalUuid(body.request_id, 'request_id');
    if (body.drink_type === 'water') {
      const water = await fileDb.addWaterForAccount(auth.account.id, player.id, requestId);
      if (!water) throw new ApiError(409, 'The selected player is no longer available', 'STALE_SELECTION');
      return NextResponse.json(water, { status: 201 });
    }
    if (!isDrinkType(body.drink_type)) {
      throw new ApiError(400, 'drink_type must be beer, wine, shot, or water', 'INVALID_DRINK_TYPE');
    }
    // Bank rolls under the current standings before this drink can change them.
    await fileDb.settlePowers(player.league_id).catch(error => console.error('Failed to settle rolls:', error));
    const drink = await fileDb.addDrinkForAccount(auth.account.id, player.id, body.drink_type, requestId);
    if (!drink) throw new ApiError(409, 'The selected player is no longer available', 'STALE_SELECTION');
    return NextResponse.json(drink, { status: 201 });
  } catch (error) {
    return handleRouteError(error, 'Failed to add drink');
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireServerSession();
    const player = await requireActivePlayer(auth);
    const params = new URL(request.url).searchParams;
    const drinkId = positiveInteger(params.get('id'), 'id');
    const deleted = params.get('type') === 'water'
      ? await fileDb.deleteWaterForPlayer(drinkId, player.id)
      : await fileDb.deleteDrinkForPlayer(drinkId, player.id);
    if (!deleted) return NextResponse.json({ error: 'Drink not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to delete drink');
  }
}
