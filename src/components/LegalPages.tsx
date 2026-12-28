import { ArrowLeft, ExternalLink, Mail, ShieldCheck } from "lucide-react";

export type PrivacyPolicyPageProps = {
  onBack: () => void;
  onOpenConsent: () => void;
};

export type TermsPageProps = {
  onBack: () => void;
};

export function PrivacyPolicyPage({ onBack, onOpenConsent }: PrivacyPolicyPageProps) {
  return (
    <article className="legal-page" aria-labelledby="privacy-policy-heading">
      <div className="legal-top-bar">
        <button type="button" className="legal-back-btn" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          <span>Back to portfolio</span>
        </button>
        <span className="legal-updated">Last updated: December 2026</span>
      </div>

      <header className="legal-header">
        <h1 id="privacy-policy-heading" className="legal-title">
          Privacy Policy
        </h1>
        <p className="legal-lead">
          This portfolio is built with minimal data collection by design. It runs no advertising
          trackers, no third-party marketing scripts, and no cross-site cookies.
        </p>
      </header>

      <div className="legal-body">
        <section className="legal-section">
          <h2 className="legal-heading">1. Zero tracking or advertising cookies</h2>
          <p className="legal-text">
            This site does not install analytics pixels, behavioral tracking scripts, or advertising
            cookies. Your visit is not profiled, sold, or shared with ad networks.
          </p>
        </section>

        <section className="legal-section">
          <h2 className="legal-heading">2. Third-party requests made by your browser</h2>
          <p className="legal-text">
            To render live project metadata and typography, your browser contacts the following
            endpoints directly. Standard network metadata such as your IP address and user-agent
            string are handled by those providers under their respective privacy policies:
          </p>
          <ul className="legal-list">
            <li>
              <code className="legal-code">api.github.com</code> — retrieves public repository
              metadata (descriptions, stars, languages, and timestamps) for{" "}
              <code className="legal-code">Eshtiaq-a</code>.
            </li>
            <li>
              <code className="legal-code">fonts.googleapis.com</code> — serves display and
              monospace web fonts used across the site.
            </li>
            <li>
              Optional <code className="legal-code">CURATION_ENDPOINT</code> — contacted only if you
              explicitly visit <code className="legal-code">/admin/submit</code> and submit a
              curation payload. Never called during normal browsing.
            </li>
          </ul>
        </section>

        <section className="legal-section">
          <h2 className="legal-heading">3. Minimal local browser storage</h2>
          <p className="legal-text">
            Depending on your choices in the storage preferences panel, this site may store up to
            two small JSON entries in your browser&apos;s <code className="legal-code">localStorage</code>:
          </p>
          <ul className="legal-list">
            <li>
              <strong>Consent preferences</strong> (<code className="legal-code">portfolio_consent_v1</code>) —
              essential record of your storage choices so the consent banner does not reappear on
              every visit.
            </li>
            <li>
              <strong>Optional GitHub repository cache</strong> (15-minute TTL) — enabled only when
              you allow local caching, helping avoid GitHub API rate limits on repeat page loads.
            </li>
            <li>
              <strong>Optional in-browser request diagnostics</strong> — kept strictly in memory for
              the current tab when enabled to power the request telemetry view; cleared when you
              close the tab and never transmitted externally.
            </li>
          </ul>
          <p className="legal-text">
            If your browser sends a Global Privacy Control (GPC) or Do Not Track signal, optional
            storage settings default to off automatically.
          </p>
          <div className="legal-inline-actions">
            <button type="button" className="legal-action-btn" onClick={onOpenConsent}>
              <ShieldCheck size={16} strokeWidth={1.85} aria-hidden="true" />
              <span>Manage storage preferences</span>
            </button>
          </div>
        </section>

        <section className="legal-section">
          <h2 className="legal-heading">4. Your rights &amp; contact</h2>
          <p className="legal-text">
            You can revoke optional storage at any time using the button above or by clearing site
            data in your browser settings. Because no personal accounts or server-side visitor logs
            are maintained by this portfolio, no personal data is stored on portfolio servers.
          </p>
          <p className="legal-text">
            For privacy questions or removal requests related to email correspondence, contact
            Eshtiaq Ahmad at{" "}
            <a className="legal-link" href="mailto:eshtiaqahmad14@gmail.com">
              <Mail size={14} strokeWidth={1.85} aria-hidden="true" />
              <span>eshtiaqahmad14@gmail.com</span>
            </a>
            .
          </p>
        </section>
      </div>
    </article>
  );
}

export function TermsPage({ onBack }: TermsPageProps) {
  return (
    <article className="legal-page" aria-labelledby="terms-heading">
      <div className="legal-top-bar">
        <button type="button" className="legal-back-btn" onClick={onBack}>
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          <span>Back to portfolio</span>
        </button>
        <span className="legal-updated">Last updated: December 2026</span>
      </div>

      <header className="legal-header">
        <h1 id="terms-heading" className="legal-title">
          Terms &amp; Conditions
        </h1>
        <p className="legal-lead">
          Plain terms covering open-source project licenses, live GitHub metadata, acceptable use,
          and external links on Eshtiaq Ahmad&apos;s portfolio.
        </p>
      </header>

      <div className="legal-body">
        <section className="legal-section">
          <h2 className="legal-heading">1. Open-source repository licenses</h2>
          <p className="legal-text">
            Source code in each linked GitHub project is governed by the specific open-source
            license published inside that repository. Unless otherwise stated in a repository&apos;s{" "}
            <code className="legal-code">LICENSE</code> file, portfolio prose, case-study writeups,
            and visual design remain the property of Eshtiaq Ahmad.
          </p>
        </section>

        <section className="legal-section">
          <h2 className="legal-heading">2. Accuracy of live GitHub data</h2>
          <p className="legal-text">
            Project lists, descriptions, primary languages, star counts, and update timestamps are
            fetched from GitHub&apos;s public API and cached locally for up to 15 minutes when
            enabled. Information is provided on an &ldquo;as-is&rdquo; basis without warranty of
            continuous availability or real-time synchronization.
          </p>
        </section>

        <section className="legal-section">
          <h2 className="legal-heading">3. Acceptable use</h2>
          <p className="legal-text">
            You agree not to run automated scraping tools against this site, attempt unauthorized
            access, or submit spam or abusive payloads to the{" "}
            <code className="legal-code">/admin/submit</code> curation endpoint.
          </p>
        </section>

        <section className="legal-section">
          <h2 className="legal-heading">4. External links disclaimer</h2>
          <p className="legal-text">
            This portfolio links to live project deployments and external profiles, including{" "}
            <a
              className="legal-link"
              href="https://wreckship.me"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>wreckship.me</span>
              <ExternalLink size={13} strokeWidth={1.85} aria-hidden="true" />
            </a>
            ,{" "}
            <a
              className="legal-link"
              href="https://www.clearcart.live/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>clearcart.live</span>
              <ExternalLink size={13} strokeWidth={1.85} aria-hidden="true" />
            </a>
            ,{" "}
            <a
              className="legal-link"
              href="https://stash-saver.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>stash-saver.vercel.app</span>
              <ExternalLink size={13} strokeWidth={1.85} aria-hidden="true" />
            </a>
            , GitHub, and LinkedIn. External sites operate independently under their own terms,
            uptime, and privacy policies.
          </p>
        </section>

        <section className="legal-section">
          <h2 className="legal-heading">5. Contact</h2>
          <p className="legal-text">
            Questions about licensing, attribution, or these terms can be sent directly to{" "}
            <a className="legal-link" href="mailto:eshtiaqahmad14@gmail.com">
              <Mail size={14} strokeWidth={1.85} aria-hidden="true" />
              <span>eshtiaqahmad14@gmail.com</span>
            </a>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
