import { Facts, Questions, Start, Top } from "@/site/components/parts";
import { Plans } from "@/site/components/plans";
import { seo, trail } from "@/site/seo";

export const metadata = seo("/pricing", "Pricing: free today, Pro coming soon", "Hollyassist is free, with every feature included and no card needed. See what we’re planning for Hollyassist Pro and what it may cost.");

const ROWS: [string, string, string][] = [
  ["Join a trip", "Yes", "Yes"],
  ["Add expenses and see reports", "Yes", "Yes"],
  ["Create and organise trips", "Yes", "Yes"],
  ["Checklists, weather and nearby places", "Yes", "Yes"],
  ["Receipt photos", "Standard room", "Much more room"],
  ["A second organiser", "No", "Planned"],
  ["Spreadsheet export", "No", "Planned"],
  ["Trip budgets", "No", "Planned"],
  ["Support", "By message", "Answered first"],
];

export default function Pricing() {
  return (
    <>
      <Facts data={trail(["Home", "/"], ["Pricing", "/pricing"])} />
      <Top title="Free today, with everything included"><p className="lead">No card and no trial. Pro is planned for people who organise a lot of trips.</p></Top>
      <section className="band"><div className="wrap"><Plans /></div></section>
      <section className="band pale">
        <div className="wrap narrow" data-reveal>
          <h2>Compare the plans</h2>
          <table className="compare">
            <thead><tr><td /><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
            <tbody>{ROWS.map(([what, free, pro]) => <tr key={what}><th scope="row">{what}</th><td>{free}</td><td>{pro}</td></tr>)}</tbody>
          </table>
          <p className="fine">Some of today’s features may become part of Pro. Joining a trip, adding expenses and seeing the reports won’t.</p>
        </div>
      </section>
      <section className="band"><div className="wrap narrow" data-reveal><h2>Questions</h2><Questions most={3} /></div></section>
      <Start />
    </>
  );
}
