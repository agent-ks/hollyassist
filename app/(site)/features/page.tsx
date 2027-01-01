import { Icon } from "@/site/components/icons";
import { Facts, Start, Top } from "@/site/components/parts";
import { Phone } from "@/site/components/phone";
import { FEATURE_GROUPS } from "@/site/content/features";
import { seo, trail } from "@/site/seo";

export const metadata = seo("/features", "Features: packing lists, shared costs, reports", "Everything Hollyassist does for a group family holiday: shared checklists, stay details, weather, six ways to split costs, receipts and clear reports.");

const SCREENS: Record<string, [string, string]> = {
  plan: ["trip", "The trip screen"], pack: ["checklist", "The checklist screen"], split: ["expenses", "The expenses screen"], report: ["year", "The My year report"],
};

export default function Features() {
  return (
    <>
      <Facts data={trail(["Home", "/"], ["Features", "/features"])} />
      <Top title="Everything your group needs for the trip">
        <p className="lead">Every feature below is free today.</p>
        <nav className="jump" aria-label="Groups of features">{FEATURE_GROUPS.map((g) => <a key={g.id} href={`#${g.id}`}>{g.title}</a>)}</nav>
      </Top>
      {FEATURE_GROUPS.map((g) => (
        <section className="band group" id={g.id} key={g.id}>
          <div className="wrap">
            <div className="group-picture" data-reveal><Phone screen={SCREENS[g.id][0]} alt={SCREENS[g.id][1]} /></div>
            <div>
              <div data-reveal><h2>{g.title}</h2><p className="lead">{g.intro}</p></div>
              <ul className="features">
                {g.features.map((f) => <li key={f.title} data-reveal><Icon name={f.icon} /><h3>{f.title}</h3><p>{f.text}</p></li>)}
              </ul>
            </div>
          </div>
        </section>
      ))}
      <Start />
    </>
  );
}
