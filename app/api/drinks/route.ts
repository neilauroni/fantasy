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
    if (!isDrinkType(body.drink_type)) {
      throw new ApiError(400, 'drink_type must be beer, wine, or shot', 'INVALID_DRINK_TYPE');
    }
    const requestId = optionalUuid(body.request_id, 'request_id');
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
    const drinkId = positiveInteger(new URL(request.url).searchParams.get('id'), 'id');
    const deleted = await fileDb.deleteDrinkForPlayer(drinkId, player.id);
    if (!deleted) return NextResponse.json({ error: 'Drink not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(error, 'Failed to delete drink');
  }
}
