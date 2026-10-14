import { loadLearner } from '@/lib/learner-store';
import { collectStudyNotes } from '@/lib/study-notes';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { state } = await loadLearner();
    return Response.json({ notes: collectStudyNotes(state) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const unauthorized = error instanceof Error && error.message === 'AUTH';
    return Response.json({ error: unauthorized ? 'Sign in to see your saved notes.' : 'Could not load your notes. Please try again.' }, { status: unauthorized ? 401 : 500 });
  }
}
