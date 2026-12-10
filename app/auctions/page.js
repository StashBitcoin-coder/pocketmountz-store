import Header from '../Header';
import { pageMeta } from '../../lib/seo';

export const metadata = pageMeta('/auctions', 'Auction', 'One piece. Highest bid wins.');
import PageBackdrop from '../PageBackdrop';
import AuctionsClient from './AuctionsClient';

export default function AuctionsPage() {
  return (
    <>
      <PageBackdrop />
      <Header />
      <div className="wrap">
        <AuctionsClient />
      </div>
    </>
  );
}
