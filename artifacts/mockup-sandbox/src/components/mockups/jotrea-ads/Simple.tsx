import './_simple.css';

export function Simple() {
  return (
    <main className="jotrea-simple" aria-label="Jotrea GLP-1 tracking advertisement">
      <img
        className="jotrea-simple__logo"
        src="/__mockup/images/jotrea-ads/logo.png"
        alt="Jotrea"
      />
      <div className="jotrea-simple__copy">
        <h1 className="jotrea-simple__headline">
          <span>GLP-1 tracking.</span>
          <span>Made simple.</span>
        </h1>
        <p className="jotrea-simple__support">Doses, weight &amp; daily records.</p>
      </div>
      <figure className="jotrea-simple__capture">
        <img
          src="/__mockup/images/jotrea-ads/01-dashboard.png"
          alt="Jotrea dashboard showing the tracked-dose due card with fictional demo data."
        />
      </figure>
    </main>
  );
}
