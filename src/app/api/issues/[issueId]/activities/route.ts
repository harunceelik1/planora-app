import { NextResponse } from 'next/server';
import { db } from '@/lib/prisma';
import { listIssueActivities } from '@/lib/issue-activity';
import { getProjectMembership, getSessionUserId } from '@/lib/project-access';

export async function GET(_req: Request, { params }: { params: Promise<{ issueId: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { issueId } = await params;
  if (!issueId) return NextResponse.json({ error: 'missing_issueId' }, { status: 400 });

  try {
    const issue = await db.issue.findUnique({
      where: { id: issueId },
      select: { projectId: true },
    });
    // Var olmayan görev ile erişimi olmayan görevi ayırt ettirmemek için ikisinde de 404.
    if (!issue || !(await getProjectMembership(issue.projectId, userId))) {
      return NextResponse.json({ error: 'Issue not found' }, { status: 404 });
    }

    const activities = await listIssueActivities(issueId, 200);
    return NextResponse.json({ success: true, data: activities });
  } catch (err) {
    console.error('Failed to list activities', err);
    return NextResponse.json({ success: false, error: 'failed' }, { status: 500 });
  }
}
