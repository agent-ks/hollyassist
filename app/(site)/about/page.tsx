import Link from "next/link";
import { Facts, Start, Top } from "@/site/components/parts";
import { Phone } from "@/site/components/phone";
import { seo, trail } from "@/site/seo";

export const metadata = seo("/about", "About the family trip planner", "Why Hollyassist exists: a simple, private way for families to plan a holiday together, share the work and settle the costs without awkward conversations.");

export default function About() {
  return (
    <>
      <Facts data={trail(["Home", "/"], ["About", "/about"])} />
      <Top title="Going away together should be the easy part"><p className="lead">Hollyassist is a small web app for families who share a holiday.</p></Top>
      <section className="band">
        <div className="wrap two">
          <div className="prose">
            <h2>Why we built it</h2>
            <p>Trips with other families are some of the best ones. They also come with a group chat that scrolls forever, three cool boxes and no can opener, and a spreadsheet that one person ends up looking after.</p>
            <p>General cost-splitting apps don’t know what a family is. Two adults and a toddler aren’t the same as one person, and the kids’ ski lessons shouldn’t be shared with the family that has no kids. Hollyassist starts with families, and everything else follows from that.</p>
            <h2>How we make it</h2>
            <ul>
              <li><b>Quick to use.</b> Most things take two fields and a tap, because you’re on holiday.</li>
              <li><b>Clear to everyone.</b> Reports make sense in a screenshot, even to someone without the app.</li>
              <li><b>Careful with what’s yours.</b> Private lists and personal spending stay in your family. There are no ads, and we don’t sell data.</li>
            </ul>
            <h2>What’s next</h2>
            <p>App Store and Google Play versions are planned, and a <Link href="/pricing">Pro plan</Link> for people who organise a lot of trips. If there’s something you’d like to see, <Link href="/contact">tell us</Link>.</p>
          </div>
          <div className="story-picture" data-reveal><Phone screen="report" alt="A trip report in Hollyassist" /></div>
        </div>
      </section>
      <Start />
    </>
  );
}
