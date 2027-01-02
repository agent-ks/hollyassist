import Link from "next/link";
import { Facts, Top } from "@/site/components/parts";
import { LEGAL_DATE } from "@/site/config";
import { seo, trail } from "@/site/seo";

export const metadata = seo("/terms", "Terms of use", "The simple rules for using Hollyassist: what you can expect from us, what we ask of you, and how the free service works.");

export default function Terms() {
  return (
    <>
      <Facts data={trail(["Home", "/"], ["Terms of use", "/terms"])} />
      <Top title="Terms of use"><p className="lead">In plain words. Last changed {LEGAL_DATE}.</p></Top>
      <div className="wrap prose legal">
        <p>By creating an account or using Hollyassist, you agree to these terms. If you don’t agree, please don’t use it.</p>
        <h2>What Hollyassist does</h2>
        <p>Hollyassist helps families plan a trip, keep checklists and work out shared costs. It doesn’t hold or move money, and it isn’t a financial or travel service. Payments between families are for you to agree and make yourselves.</p>
        <h2>Your account</h2>
        <ul>
          <li>You need to be at least 16.</li>
          <li>Use an email address that is yours, and keep your password to yourself.</li>
          <li>Tell us if you think somebody else has used your account.</li>
        </ul>
        <h2>What you add</h2>
        <p>What you add stays yours. You let us store it and show it to the people on your trip, so that the app can work. Add only what you have the right to share, and remember that everyone on a trip can read its shared parts.</p>
        <h2>Please don’t</h2>
        <ul>
          <li>break the law, or harass or deceive anyone;</li>
          <li>try to get into trips or accounts that aren’t yours;</li>
          <li>overload the service or interfere with how it works.</li>
        </ul>
        <p>We may close an account that does any of these.</p>
        <h2>Price</h2>
        <p>Hollyassist is free at the moment. We may add a paid plan later. We’ll never charge you unless you choose a paid plan first. See <Link href="/pricing">pricing</Link>.</p>
        <h2>Weather, places and opening hours</h2>
        <p>These come from other companies and can be wrong or out of date. Check anything important, especially if safety depends on it.</p>
        <h2>If something goes wrong</h2>
        <p>We work to keep Hollyassist accurate and available, but we can’t promise that it will always be either. Check the figures before you pay anyone, and keep your own copy of anything you can’t afford to lose. As far as the law allows, we aren’t responsible for losses that come from using a free service. Nothing here takes away rights that consumer law gives you.</p>
        <h2>Changes and ending</h2>
        <p>We may change the service or these terms, and will update this page when we do. You can stop using Hollyassist at any time, and <Link href="/help/delete-account">delete your account</Link>.</p>
      </div>
    </>
  );
}
