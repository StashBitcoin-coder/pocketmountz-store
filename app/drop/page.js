import Header from '../Header';
import PageBackdrop from '../PageBackdrop';
import DropClient from './DropClient';
import { DROP } from '../../lib/dropConfig';

export default function DropPage() {
  return (
    <>
      <PageBackdrop />
      <Header />
      <div className="wrap drop-page">
        <DropClient drop={DROP} />
      </div>
    </>
  );
}
