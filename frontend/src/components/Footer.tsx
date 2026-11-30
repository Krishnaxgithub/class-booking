const REPO = "https://github.com/Krishnaxgithub/class-booking";
const LINKEDIN = "https://www.linkedin.com/in/sharmakrishnaa/";

const linkCls = "text-sm font-medium text-bone/70 transition hover:text-volt";

export default function Footer({ onLogin }: { onLogin: () => void }) {
  return (
    <footer className="border-t border-bone/15">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <span className="font-display text-3xl uppercase tracking-wide">
            Pulse<span className="text-volt">.</span>
          </span>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-bone/70">
            Class booking for Pulse Studio. Staff schedule, instructors mark attendance, and the waitlist moves on its own.
          </p>
          <a
            href={LINKEDIN}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex items-center gap-2 border border-bone/50 px-6 py-2.5 text-sm font-semibold uppercase tracking-wider transition hover:border-volt hover:bg-volt hover:text-onvolt"
          >
            Connect on LinkedIn <span aria-hidden>↗</span>
          </a>
        </div>

        <nav className="flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-volt">Explore</p>
          <button onClick={onLogin} className={linkCls + " text-left"}>Sign in</button>
          <a href="#demo" className={linkCls}>Try the waitlist</a>
        </nav>

        <nav className="flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-volt">Project</p>
          <a href={REPO} target="_blank" rel="noreferrer" className={linkCls}>Source on GitHub</a>
          <a href={REPO + "/tree/main/docs"} target="_blank" rel="noreferrer" className={linkCls}>Design docs</a>
          <a href={REPO + "/blob/main/SUBMISSION.md"} target="_blank" rel="noreferrer" className={linkCls}>Submission notes</a>
        </nav>
      </div>

      <div className="border-t border-bone/15">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-6 text-xs text-bone/60 md:flex-row md:items-start md:justify-between">
          <p>Built with React, FastAPI and PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
}
