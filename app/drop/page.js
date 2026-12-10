import Header from '../Header';
import { pageMeta } from '../../lib/seo';

export const metadata = pageMeta('/drop', 'The Drop', 'Limited editions. Free to enter. Luck of the draw.');
import PageBackdrop from '../PageBackdrop';
import DropClient from './DropClient';
import { getCurrentDrop } from '../../lib/drops';

export const fetchCache = 'force-no-store';
export const dynamic = 'force-dynamic';

export default async function DropPage() {
  let drop = null;
  try { drop = await getCurrentDrop(); } catch (e) {}
  return (
    <>
      <PageBackdrop />
      <Header />
      <div className="wrap drop-page">
        <DropClient drop={drop} />
      </div>
    </>
  );
}
