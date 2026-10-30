import { useNavigate } from "react-router-dom";

// Replace with the address you want users to write to before going public
const CONTACT_EMAIL = "support@sledgd.example";
const UPDATED = "30 October 2026";

function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", padding: "24px 20px 64px" }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: 14, fontWeight: 700, cursor: "pointer", padding: 0, marginBottom: 24 }}>← Back</button>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 36, letterSpacing: "-0.02em", margin: "0 0 6px" }}>{title}</h1>
        <p style={{ color: "var(--text-muted)", fontSize: 12, margin: "0 0 32px" }}>Last updated {UPDATED}</p>
        <div className="legal-body" style={{ fontSize: 14, lineHeight: 1.7, color: "rgb(var(--fg) / 0.8)" }}>
          <style>{`.legal-body h2{font-size:17px;color:var(--text-primary);margin:28px 0 8px}.legal-body ul{padding-left:20px}.legal-body a{color:var(--accent)}`}</style>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>Sledgd is a cricket fan community where you rate matches and players, write reviews and vote in polls. This page explains what we collect and why.</p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Account details:</b> your email or phone number, your username, and your password (stored only as a one-way hash, never in readable form).</li>
        <li><b>What you post:</b> match ratings, player ratings, reviews, likes, reports and Fan Meter votes.</li>
        <li><b>Guest votes:</b> if you vote without an account, your browser keeps a random ID so you can change your vote. It is not linked to your identity.</li>
        <li><b>Notifications:</b> if you ask to be reminded about a match, we store the push address your browser gives us for that reminder.</li>
        <li><b>Basic technical data:</b> your IP address is used briefly to stop spam and brute-force login attempts. We don't use advertising trackers.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To run your account and show your reviews and ratings to other fans under your username.</li>
        <li>To keep the community safe: automatic checks for abusive language, and user reports.</li>
        <li>To build <b>Fan Pulse</b>: aggregated, anonymous statistics such as average player ratings and overall fan mood for a match. These may be shared with cricket organisations, broadcasters or media partners. They never include your email, phone number or password.</li>
      </ul>

      <h2>What we don't do</h2>
      <ul>
        <li>We don't sell your personal information.</li>
        <li>We don't show your email or phone number to anyone.</li>
      </ul>

      <h2>Your choices</h2>
      <ul>
        <li>You can delete any of your reviews at any time.</li>
        <li>You can ask us to delete your account and everything linked to it by writing to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</li>
        <li>You can turn off match reminders in your browser's notification settings.</li>
      </ul>

      <h2>Contact</h2>
      <p>Questions about privacy: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </LegalPage>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms of Use">
      <p>By using Sledgd you agree to these terms. If you don't agree, please don't use the service.</p>

      <h2>Your account</h2>
      <ul>
        <li>Keep your password private. You're responsible for what's posted from your account.</li>
        <li>One person, one account. Don't impersonate other people.</li>
      </ul>

      <h2>Community rules</h2>
      <ul>
        <li>Banter about cricket is welcome. Abuse, slurs, threats, harassment and hate speech are not.</li>
        <li>No spam, advertising, or posting other people's personal information.</li>
        <li>Reviews with abusive language may be held back automatically, and reviews reported by several fans are hidden until we review them. We may remove content or suspend accounts that break these rules.</li>
      </ul>

      <h2>Your content</h2>
      <p>You own the reviews you write. By posting, you let Sledgd display them in the app and include them, anonymously and in aggregate, in Fan Pulse statistics.</p>

      <h2>Match data and features</h2>
      <ul>
        <li>Scores and fixtures come from third-party data providers and may be delayed or incorrect.</li>
        <li>Some features are marked <b>Concept</b> (for example the momentum graph and sample squads). They are previews and don't represent official match data.</li>
        <li>AI predictions and sentiment labels are estimates for fun, not facts or betting advice.</li>
      </ul>

      <h2>No warranty</h2>
      <p>Sledgd is provided as is, without guarantees of availability or accuracy. Sledgd is an independent fan project and is not affiliated with the BCCI, ICC, IPL or any team.</p>

      <h2>Changes</h2>
      <p>We may update these terms. If we make important changes we'll let you know in the app.</p>

      <h2>Contact</h2>
      <p><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
    </LegalPage>
  );
}
