// Database configuration - automatically switches between file-based and real DB

export const USE_MOCK_DB = !process.env.POSTGRES_URL;

export function getDbMode() {
  return USE_MOCK_DB ? 'file' : 'postgres';
}

export function logDbMode() {
  if (USE_MOCK_DB) {
    console.log('📁 Using FILE DATABASE (data/db.json) for local development');
    console.log('💾 Data persists across server restarts');
    console.log('💡 To use real Postgres, set POSTGRES_URL in .env.local');
  } else {
    console.log('🐘 Using POSTGRES DATABASE');
  }
}
