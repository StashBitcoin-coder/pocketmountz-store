import Header from '../../Header';
import AuctionAdminClient from './AuctionAdminClient';

// Admin pages stay out of search results
export const metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default function AdminAuctionPage() {
  return (
    <>
      <Header />
      <div className="wrap">
        <AuctionAdminClient />
      </div>
    </>
  );
}
