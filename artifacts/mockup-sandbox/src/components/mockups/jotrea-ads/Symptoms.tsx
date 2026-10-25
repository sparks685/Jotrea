import './_symptoms.css';

/** Static campaign artwork. The chart is a crop of the real app capture. */
export function Symptoms() {
  return (
    <main className="jotrea-symptoms-art" aria-label="Jotrea symptom tracking">
      <img
        className="jotrea-symptoms-logo"
        src="/__mockup/images/jotrea-ads/logo.png"
        alt="Jotrea"
      />
      <h1 className="jotrea-symptoms-headline">
        <span>Track how</span>
        <span>you feel.</span>
      </h1>
      <p className="jotrea-symptoms-support">
        Keep symptoms with your dose history.
      </p>
      <div className="jotrea-symptoms-capture">
        <img
          src="/__mockup/images/jotrea-ads/02-dose-history.png"
          alt="Jotrea’s Side Effect Trends panel showing fictional demo symptom records"
        />
      </div>
    </main>
  );
}
