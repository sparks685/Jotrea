import './_history.css';

export function History() {
  return (
    <main className="jotrea-history" aria-label="Jotrea dose history campaign artwork">
      <img
        className="jotrea-history__logo"
        src="/__mockup/images/jotrea-ads/logo.png"
        alt="Jotrea"
      />
      <div className="jotrea-history__copy">
        <h1 className="jotrea-history__headline">
          <span>Your dose history.</span>
          <span>All together.</span>
        </h1>
        <p className="jotrea-history__support">
          A simpler GLP-1 tracking routine.
        </p>
      </div>
      <figure className="jotrea-history__capture">
        <img
          src="/__mockup/images/jotrea-ads/02-dose-history.png"
          alt="Jotrea Dose Log showing recorded doses, dates, injection sites and side effect trends using fictional demo data."
        />
      </figure>
    </main>
  );
}
