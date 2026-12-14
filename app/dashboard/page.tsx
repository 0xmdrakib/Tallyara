import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { Dashboard } from '@/components/workspace/dashboard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Workspace · Tallyara', robots: { index: false, follow: false } };

export default async function WorkspacePage() {
  if (!await getCurrentUser()) redirect('/sign-in');
  return <Dashboard />;
}
