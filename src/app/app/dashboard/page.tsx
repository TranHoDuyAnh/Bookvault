import { redirect } from 'next/navigation';

// Kept so old links, bookmarks and push notifications still land on the home page.
export default function DashboardRedirect() {
  redirect('/app/today');
}
