import { NextResponse } from 'next/server';
import { requireActivePlayer, requireServerSession } from '@/lib/auth';
import { ApiError, handleRouteError, readJsonObject } from '@/lib/api';
import { CaboRuleError, caboView, type CaboMove } from '@/lib/cabo';
import { fileDb } from '@/lib/file-db';

const SIMPLE = ['join', 'leave', 'start', 'ready', 'draw', 'take', 'discard', 'done', 'pass', 'cabo', 'skip'] as const;

function whole(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new ApiError(400, `${field} must be a whole number`, 'INVALID_INPUT');
  }
  return value;
}

function parseMove(body: Record<string, unknown>): CaboMove {
  const simple = SIMPLE.find(action => action === body.action);
  if (simple) return { action: simple };
  switch (body.action) {
    case 'swap':
      if (!Array.isArray(body.slots) || body.slots.length > 60) {
        throw new ApiError(400, 'slots must be a list of cards', 'INVALID_INPUT');
      }
      return { action: 'swap', slots: body.slots.map(slot => whole(slot, 'slots')) };
    case 'peek':
      return { action: 'peek', slot: whole(body.slot, 'slot') };
    case 'spy':
      return { action: 'spy', playerId: whole(body.player_id, 'player_id'), slot: whole(body.slot, 'slot') };
    case 'trade':
      return {
        action: 'trade', slot: whole(body.slot, 'slot'),
        playerId: whole(body.player_id, 'player_id'), theirSlot: whole(body.their_slot, 'their_slot'),
      };
    default:
      throw new ApiError(400, 'Unknown move', 'INVALID_MOVE');
  }
}

export async function GET() {
  try {
    const player = await requireActivePlayer(await requireServerSession());
    const { version, state, nowMs } = await fileDb.readCabo(player.league_id);
    return NextResponse.json({ version, me_id: player.id, ...caboView(state, player.id, nowMs) });
  } catch (error) {
    return handleRouteError(error, 'Failed to load the Cabo table');
  }
}

export async function POST(request: Request) {
  try {
    const player = await requireActivePlayer(await requireServerSession());
    const move = parseMove(await readJsonObject(request));
    const { version, state, nowMs } = await fileDb.moveCabo(player.league_id, { id: player.id, name: player.name }, move);
    return NextResponse.json({ version, me_id: player.id, ...caboView(state, player.id, nowMs) });
  } catch (error) {
    if (error instanceof CaboRuleError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 409 });
    }
    return handleRouteError(error, 'Failed to make that move');
  }
}
