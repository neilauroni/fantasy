import { cookies } from 'next/headers';
import { fileDb, Session } from './file-db';

export async function getServerSession(): Promise<{ token: string; session: Session } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('session')?.value;
  if (!token) return null;
  const session = await fileDb.getSession(token);
  if (!session) return null;
  return { token, session };
}
