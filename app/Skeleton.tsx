// Loading placeholders shaped like the page that is coming, shown while moving between pages inside the site
// (NavSkeleton). They are decorative (aria-hidden); a screen reader hears one "Loading" status instead. A short delay in
// the CSS keeps them from flashing on fast navigations, and they stay still under reduced motion. They are never part
// of a page's own HTML, so a first visit, a visitor without JavaScript and search engines always get the real page.

const Block = ({ className }: { className: string }) => <span className={`skel ${className}`} />;

function Status({ what }: { what: string }) {
  return <p className="sr-only" role="status">Loading {what}…</p>;
}

/** Home: the hero (copy beside a poster), then a rail of posters. */
export function HomeSkeleton() {
  return (
    <div className="skeleton-page" aria-busy="true">
      <Status what="this week’s releases" />
      <div aria-hidden="true">
        <div className="sk-hero">
          <div className="sk-stack">
            <Block className="sk-title" />
            <Block className="sk-line sk-w40" />
            <Block className="sk-clock" />
            <Block className="sk-line sk-w70" />
            <Block className="sk-line sk-w60" />
            <div className="sk-buttons"><Block className="sk-button" /><Block className="sk-button" /></div>
          </div>
          <Block className="sk-poster sk-hero-art" />
        </div>
        <PosterRail />
      </div>
    </div>
  );
}

function PosterRail() {
  return (
    <div className="sk-rail-section">
      <Block className="sk-heading" />
      <div className="sk-rail">{Array.from({ length: 6 }, (_, i) => <Block key={i} className="sk-poster" />)}</div>
    </div>
  );
}

/** Lists (Horizon, search, a season's episodes): a heading, then rows of art beside two lines of text. */
export function ListSkeleton({ what }: { what: string }) {
  return (
    <div className="skeleton-page" aria-busy="true">
      <Status what={what} />
      <div aria-hidden="true">
        <Block className="sk-title sk-w40" />
        <Block className="sk-line sk-w60" />
        <ul className="sk-rows">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i}>
              <Block className="sk-thumb" />
              <span className="sk-stack"><Block className="sk-line sk-w60" /><Block className="sk-line sk-w40" /></span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A title page: banner, then poster beside the title, facts and actions. */
export function TitleSkeleton() {
  return (
    <div className="skeleton-page" aria-busy="true">
      <Status what="this title" />
      <div aria-hidden="true">
        <Block className="sk-banner" />
        <div className="sk-title-head">
          <Block className="sk-poster" />
          <div className="sk-stack">
            <Block className="sk-title" />
            <Block className="sk-line sk-w40" />
            <Block className="sk-line sk-w70" />
            <Block className="sk-line sk-w60" />
            <div className="sk-buttons"><Block className="sk-button" /><Block className="sk-button" /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
