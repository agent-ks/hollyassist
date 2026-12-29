"use client";
import Link from "next/link";
import { AccountSection } from "@/components/account";
import { Page, ShareLink, Stale, Waiting } from "@/components/ui";
import { useLive } from "@/lib/client";
import { dateRange, today, tripPhase, tripStatus, type TripPhase } from "@/lib/dates";
import type { Me } from "@/lib/types";

const SECTIONS: [TripPhase, string][] = [
  ["current", "Current"],
  ["upcoming", "Upcoming"],
  ["completed", "Completed"],
];

export default function Home() {
  const { data: me, error, refresh } = useLive<Me>("/api/me");
  if (!me) return <Waiting error={error} retry={refresh} />;

  const account = <AccountSection me={me} refresh={refresh} />;
  if (me.trips.length === 0) {
    return (
      <Page title="Hollyassist">
        <Stale error={error} />
        <p>Plan a holiday with other families.</p>
        <Link className="button main" href="/new">Create a trip</Link>
        <p className="quiet">Been invited? Open the invite link you were sent.</p>
        {account}
      </Page>
    );
  }

  const day = today();
  return (
    <Page title="My trips">
      <Stale error={error} />
      {SECTIONS.map(([phase, heading]) => {
        const trips = me.trips
          .filter((t) => tripPhase(t, day) === phase)
          // Soonest first, except completed trips: latest first.
          .sort((a, b) => a.startDate.localeCompare(b.startDate) * (phase === "completed" ? -1 : 1));
        return (
          trips.length > 0 && (
            <section key={phase}>
              <h2>{heading}</h2>
              <ul className="list">
                {trips.map((t) => (
                  <li key={t.id}>
                    <Link className="card" href={`/trip/${t.id}`}>
                      <strong>{t.name}</strong>
                      <p className="quiet">{dateRange(t.startDate, t.endDate)} · {t.familyName}{phase === "completed" && ` · ${tripStatus(t, day)}`}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
      <Link className="button main" href="/new">Create a trip</Link>

      {account}

      <h2>Your personal link</h2>
      <p className="quiet">
        Opens all your trips on another phone, or here if your browser is cleared. Save it somewhere safe and keep it
        private: anyone who has it can use the app as you.{me.login && " It also lets you in if you forget your password."}
      </p>
      <ShareLink label="Your personal link" path={`/me/${me.personalKey}`} message="My private Hollyassist link" />
    </Page>
  );
}
