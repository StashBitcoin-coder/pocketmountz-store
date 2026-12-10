import Header from '../Header';
import PageBackdrop from '../PageBackdrop';
import ContactForm from './ContactForm';

import { pageMeta } from '../../lib/seo';

export const metadata = pageMeta('/contact', 'Contact', 'Questions, press, wholesale, or want to make work with us? Get in touch with PocketMountz.');

export default function ContactPage() {
  return (
    <>
      <PageBackdrop />
      <Header />
      <div className="wrap contact-wrap">
        <div className="page-hed">
          <p className="eyebrow">Get in touch</p>
          <h1 className="col-title">Contact</h1>
          <p className="sub">Questions, press, wholesale, or want to make work with us? Pick a topic below.</p>
        </div>
        <ContactForm />
      </div>
    </>
  );
}
