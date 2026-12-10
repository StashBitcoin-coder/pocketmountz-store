import { shopify } from '../lib/shopify';
import Header from './Header';
import { pageMeta } from '../lib/seo';
import PageBackdrop from './PageBackdrop';
import SignupForm from './SignupForm';
import { dropProductHandles } from '../lib/drops';

export const dynamic = 'force-dynamic';

export const metadata = Object.assign(pageMeta('/', null, 'PocketMountz publishes officially licensed Stephen Curry fine art collectibles: museum-quality pieces made by real artists, built to last, with provenance you can verify.'), { title: { absolute: 'PocketMountz | Fine art collectibles, sealed on Bitcoin' } });

function wasPrice(p) {
  var was = p.compareAtPriceRange && p.compareAtPriceRange.maxVariantPrice;
  return was && Number(was.amount) > Number(p.priceRange.minVariantPrice.amount) ? was : null;
}

function money(p) {
  if (!p) return '';
  try { return '$' + Math.round(Number(p.amount)).toLocaleString(); } catch (e) { return ''; }
}

function initials(name) {
  return name.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
}

export default async function Home() {
  let products = [];
  let artists = [];
  try {
    const d = await shopify(`{
      collections(first: 20) {
        edges { node { title handle image { url } } }
      }
      products(first: 250) {
        edges { node { title handle priceRange { minVariantPrice { amount currencyCode } } compareAtPriceRange { maxVariantPrice { amount currencyCode } } images(first:1){ edges { node { url } } } } }
      }
    }`);
    products = d.products.edges.map(function (e) { return e.node; });
    try {
      const hidden = await dropProductHandles();
      products = products.filter(function (p) { return !hidden.has(p.handle); });
    } catch (e) {}
    artists = d.collections.edges.map(function (e) { return e.node; });
  } catch (e) {}

  // "Preview the collection": 5 random pieces with a photo, different on every visit
  const withPhoto = products.filter(function (p) { return p.images.edges.length > 0; });
  for (let i = withPhoto.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = withPhoto[i]; withPhoto[i] = withPhoto[j]; withPhoto[j] = t;
  }
  const grid = withPhoto.slice(0, 5);

  return (
    <>
      <PageBackdrop />
      <Header />
      <div className="wrap">

        <section className="band crown-band first">
          <div className="crown-split">
            <div className="crown-text">
              <div className="slabel">The Crown</div>
              <h2 className="crown-story-title">To Be Continued&hellip;</h2>
              <p className="crown-story">This photo is of the second PocketMountz piece ever inscribed on Bitcoin.</p>
              <p className="crown-story">Made with a small group of artists and collectors who believe a collectible should be able to prove what it is: who made it, when it was made, and that it&rsquo;s the real thing.</p>
              <p className="crown-story">This card is the proof of concept. A real object, made by a real artist, with its origin permanently recorded on the oldest blockchain in the world.</p>
              <p className="crown-story">Not a certificate that can be forged. Not a scan that can be copied. The work itself, verifiable by anyone, forever.</p>
              <p className="crown-story">Collecting has always run on trust. Now that trust can be checked. This is where authentic collecting begins.</p>
              <a className="btn gold crown-btn" href="https://pocketmounts.com" target="_blank" rel="noopener noreferrer">Explore the Ordinal Vault</a>
            </div>
            <div className="crown-img-col">
              <img src="/crown-bg.jpg" alt="The Crown — PocketMountz #2" className="crown-photo" />
            </div>
          </div>
        </section>

        <section className="band">
          <div className="slabel">Real Fine Artists</div>
          <div className="stitle">The hands behind the work.</div>
          <div className="artistrow">
            {artists.map(function (a) {
              return (
                <a className="ai" href={'/collection?artist=' + a.handle} key={a.handle}>
                  <div className="av">
                    {a.image ? <img src={a.image.url} alt={a.title} /> : initials(a.title)}
                  </div>
                  <div className="nm">{a.title}</div>
                </a>
              );
            })}
          </div>
          <p className="artist-note">Every piece is credited, signed, and numbered. The artist is the art.</p>
        </section>

        <section className="band">
          <div className="slabel">Why It&rsquo;s Different</div>
          <div className="stitle">Not another trading card.</div>
          <div className="beats">
            <div className="beat"><div className="bi">&#9632;</div><h4>Fine art, not prints</h4><p>Archival pigment on metallic pearl, face-mounted to museum glass, diamond-edge finished. A real object, built to last.</p></div>
            <div className="beat"><div className="bi">&#10022;</div><h4>Signed by the athlete</h4><p>Select works are hand-signed &mdash; licensed, authentic, and rare.</p></div>
            <div className="beat"><div className="bi">&#9670;</div><h4>Proven on Bitcoin</h4><p>An Ordinal inscription seals provenance on the oldest blockchain. Verifiable by anyone, forever.</p></div>
          </div>
        </section>

        {grid.length ? (
          <section className="band">
            <div className="slabel">A First Look</div>
            <div className="stitle">Preview the collection.</div>
            <div className="pgrid">
              {grid.map(function (p) {
                var img = p.images.edges[0] ? p.images.edges[0].node.url : null;
                return (
                  <a className="pcard" href={'/collection?piece=' + encodeURIComponent(p.handle)} key={p.handle}>
                    <div className="pimg">{img ? <img src={img} alt={p.title} /> : <span className="ph">PM</span>}</div>
                    <div className="pm">
                      <div className="pt">{p.title}</div>
                      <div className="pp">{wasPrice(p) && <s className="pp-was">{money(wasPrice(p))}</s>}{money(p.priceRange.minVariantPrice)}</div>
                    </div>
                  </a>
                );
              })}
            </div>
            <div className="center"><a className="btn gold" href="/collection">Browse everything</a></div>
          </section>
        ) : null}

      </div>

      <footer>
        <div className="fbf">New drops, first.</div>
        <div className="fsub">Join the list for new releases and auctions.</div>
        <SignupForm source="home" />
        <div className="flinks">PocketMountz &nbsp;&middot;&nbsp; Real fine art, real artists &nbsp;&middot;&nbsp; Verify on-chain</div>
      </footer>
    </>
  );
}
