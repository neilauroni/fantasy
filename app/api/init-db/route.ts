import { NextResponse } from 'next/server';
import { initDatabase } from '@/lib/db';
import { USE_MOCK_DB, logDbMode } from '@/lib/db-config';
import { fileDb } from '@/lib/file-db';

export async function GET() {
  logDbMode();

  if (USE_MOCK_DB) {
    const result = await fileDb.init();
    return NextResponse.json({
      message: 'Mock database initialized (in-memory storage)',
      mode: 'mock',
      note: 'Data will be lost on server restart. Set POSTGRES_URL to use real database.',
    });
  }

  const result = await initDatabase();

  if (result.success) {
    return NextResponse.json({
      message: 'Database initialized successfully',
      mode: 'postgres',
    });
  } else {
    return NextResponse.json(
      { error: 'Failed to initialize database', details: result.error },
      { status: 500 }
    );
  }
}
