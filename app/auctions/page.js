import Header from '../Header';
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
