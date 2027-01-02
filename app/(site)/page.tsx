import Link from "next/link";
import { Headline } from "@/site/components/headline";
import { HeroButton } from "@/site/components/hero-button";
import { Icon } from "@/site/components/icons";
import { Facts, Questions, Start } from "@/site/components/parts";
import { Phone } from "@/site/components/phone";
import { Plans } from "@/site/components/plans";
import { Scene } from "@/site/components/scene";
import { SplitDemo } from "@/site/components/split-demo";
import { StoreBadges } from "@/site/components/store-badges";
import { NAME, SITE_URL } from "@/site/config";
import { FAQ } from "@/site/content/faq";
import { FEATURE_COUNT, FEATURE_GROUPS } from "@/site/content/features";
import { seo } from "@/site/seo";

const ABOUT = "A free trip planner for families who go away together. Share packing lists and stay details, split the costs fairly, and see who owes whom.";
export const metadata = seo("/", "Family trip planner that splits the costs | Hollyassist", ABOUT);

const STEPS = [
  ["Create the trip", "Add a name, the dates and where you’re staying. It takes about a minute."],
  ["Send one link", "Drop it in the group chat. Everyone picks their family and joins."],
  ["Pack and pay as you go", "Tick things off and add costs as they happen, each from your own phone."],
  ["Settle in a few taps", "The report shows who pays whom. Pay, mark it as settled, and you’re done."],
];

const STORIES = [
  {
    screen: "checklist", title: "One packing list, no double-ups",
    alt: "The checklist screen, with a shared list and a private family list",
    text: "Share the list with every family, and put a name beside whoever is bringing the cool box. Your own family’s list stays private.",
    points: ["Separate lists for going and coming home", "Suggestions from the weather and your stay", "A starter list in one tap"],
  },
  {
    screen: "expenses", title: "Add a cost before you leave the shop",
    alt: "The expenses screen, with shared costs and how each one is split",
    text: "Type the amount and what it was for. Hollyassist fills in who paid, the date and an equal split, and you can change any of them.",
    points: ["Six ways to split, chosen for each expense", "Photos of receipts", "Personal spending that only your family sees"],
  },
  {
    screen: "trip", title: "Everything about the stay, in one place",
    alt: "The trip screen, with weather, stay details and nearby places",
    text: "No more scrolling back through the chat for the wifi password. Check-in times, key codes and the address are there for every family.",
    points: ["Usual weather first, then the real forecast", "Nearest groceries, gas and restaurants", "Notes for the booking reference"],
  },
];

export default function Home() {
  return (
    <>
      <Facts data={{ "@graph": [
        { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: NAME, url: SITE_URL, logo: `${SITE_URL}/icon-512.png` },
        { "@type": "WebSite", name: NAME, url: SITE_URL, publisher: { "@id": `${SITE_URL}/#org` }, inLanguage: "en-AU" },
        { "@type": "WebApplication", name: NAME, url: SITE_URL, description: ABOUT, applicationCategory: "TravelApplication", operatingSystem: "Any", browserRequirements: "Needs JavaScript", offers: { "@type": "Offer", price: "0", priceCurrency: "AUD" }, featureList: FEATURE_GROUPS.flatMap((g) => g.features.map((f) => f.title)) },
        { "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) },
      ] }} />

      <section className="hero" data-pointer>
        <Scene />
        <div className="wrap">
          <div className="hero-text">
            <Headline />
            <p className="lead">Plan together, share the checklist and split costs fairly between families. We keep track of who owes what, so you can enjoy the time together.</p>
            <div className="actions"><HeroButton /><a className="button light" href="#how">See how it works</a></div>
            <p className="fine">Free. No card, no ads, nothing to install.</p>
          </div>
          <div className="hero-phones">
            <Phone screen="trip" alt="A trip in Hollyassist, with its weather, stay and families" first />
            <Phone screen="report" alt="A trip report showing the total, who pays whom, and each family’s share" first />
          </div>
        </div>
      </section>

      <section className="band demo-band">
        <div className="wrap">
          <div className="heading" data-reveal>
            <h2>Try the split</h2>
            <p>Three families share a house. Drag the price, change how it’s split, and watch what each family owes.</p>
          </div>
          <div data-reveal><SplitDemo /></div>
        </div>
      </section>

      <section className="band" id="features">
        <div className="wrap">
          {STORIES.map((s) => (
            <div className="story" key={s.screen}>
              <div data-reveal>
                <h2>{s.title}</h2>
                <p>{s.text}</p>
                <ul className="ticks">{s.points.map((p) => <li key={p}><Icon name="done" />{p}</li>)}</ul>
              </div>
              <div className="story-picture" data-reveal><Phone screen={s.screen} alt={s.alt} /></div>
            </div>
          ))}
        </div>
      </section>

      <section className="band pale">
        <div className="wrap">
          <div className="heading" data-reveal>
            <h2>{FEATURE_COUNT} features, all free today</h2>
            <p>Everything a group of families needs, from the first idea to the last payment.</p>
          </div>
          <div className="lists">
            {FEATURE_GROUPS.map((g) => (
              <section key={g.id} data-reveal>
                <h3>{g.title}</h3>
                <ul>{g.features.map((f) => <li key={f.title}><Icon name={f.icon} />{f.title}</li>)}</ul>
              </section>
            ))}
          </div>
          <p className="more"><Link href="/features">See what each one does <Icon name="arrow" /></Link></p>
        </div>
      </section>

      <section className="band" id="how">
        <div className="wrap">
          <div className="heading" data-reveal><h2>How it works</h2></div>
          <ol className="route">
            {STEPS.map(([title, text]) => <li key={title} data-reveal><h3>{title}</h3><p>{text}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="band get" id="get">
        <div className="wrap">
          <div data-reveal>
            <h2>On your phone today, in the stores next</h2>
            <p>Hollyassist runs in the browser, so it works on iPhone, Android and computers now. Add it to your home screen and it opens full screen, with its own icon.</p>
            <p className="more"><Link href="/help/add-to-home-screen">Add it to your home screen <Icon name="arrow" /></Link></p>
            <StoreBadges />
          </div>
          <div className="home-screen" aria-hidden="true" data-reveal>
            {["#8fdbdc", "#f6dc9d", "#f2643d", "#cfe9df"].map((c) => <i key={c} style={{ background: c }} />)}
            <span><img src="/icon.svg" alt="" width={96} height={96} loading="lazy" />Hollyassist</span>
            {["#b5e0d2", "#ffc233", "#3fb3b8", "#ffe3a3"].map((c) => <i key={c} style={{ background: c }} />)}
          </div>
        </div>
      </section>

      <section className="band" id="pricing">
        <div className="wrap">
          <div className="heading" data-reveal><h2>Free now. Pro later, if you want it.</h2></div>
          <Plans />
        </div>
      </section>

      <section className="band pale" id="about">
        <div className="wrap two">
          <div data-reveal>
            <h2>Made for trips with other families</h2>
            <p>The house gets booked by one family, the groceries by another, and the ski lessons by a third. By the last day nobody remembers who paid for what, and nobody wants to bring it up.</p>
            <p>Hollyassist keeps track from the start, so the last day is about one more swim.</p>
            <p className="more"><Link href="/about">About Hollyassist <Icon name="arrow" /></Link></p>
          </div>
          <ul className="promises" data-reveal>
            <li><Icon name="lock" /><div><h3>Private where it matters</h3><p>Your family’s own list and personal spending are never sent to other families.</p></div></li>
            <li><Icon name="done" /><div><h3>No ads, and analytics only if you agree</h3><p>We never send your expenses, names or trip details to an analytics company.</p></div></li>
            <li><Icon name="coin" /><div><h3>Right to the cent</h3><p>Every total opens to show the expenses behind it.</p></div></li>
          </ul>
        </div>
      </section>

      <section className="band" id="faq">
        <div className="wrap two">
          <div data-reveal>
            <h2>Questions people ask</h2>
            <p>There’s more in the <Link href="/help">help centre</Link>, or you can <Link href="/contact">send us a message</Link>.</p>
          </div>
          <div data-reveal><Questions /></div>
        </div>
      </section>
      <Start />
    </>
  );
}
