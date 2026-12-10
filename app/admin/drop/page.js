import Header from '../../Header';
import DropAdminClient from './DropAdminClient';

// Admin pages stay out of search results
export const metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default function AdminDropPage() {
  return (
    <>
      <Header />
      <div className="wrap">
        <DropAdminClient />
      </div>
    </>
  );
}
