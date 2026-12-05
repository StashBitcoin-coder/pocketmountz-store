// Site-wide footer (added in layout.js).

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.4" cy="6.6" r="1.2" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" />
    </svg>
  );
}

function HouseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3.5 11 12 4l8.5 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.8 9.5V20h12.4V9.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M10 20v-5.5h4V20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

var SOCIALS = [
  { name: 'PocketMountz on Instagram', href: 'https://www.instagram.com/pocketmountz/', Icon: InstagramIcon },
  { name: 'PocketMountz on X', href: 'https://x.com/pocketmountz', Icon: XIcon },
  { name: 'Canvas Marketing', href: 'https://canvasmktg.com/', Icon: HouseIcon },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <nav className="sf-links" aria-label="Footer">
        <a href="/about">About</a>
        <a href="/contact">Contact</a>
        <a href="/contact?type=artist">Artist Application</a>
      </nav>
      <div className="sf-socials">
        {SOCIALS.map(function (s) {
          var Icon = s.Icon;
          return (
            <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.name} title={s.name} className="sf-social">
              <Icon />
            </a>
          );
        })}
      </div>
      <div className="sf-copy">&copy;2026 PocketMountz Inc.</div>
      <a className="sf-credit" href="http://www.photo-synthesis.com" target="_blank" rel="noopener noreferrer">made by: Photo-Synthesis</a>
    </footer>
  );
}
