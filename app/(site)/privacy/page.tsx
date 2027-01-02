import Link from "next/link";
import { Facts, Top } from "@/site/components/parts";
import { LEGAL_DATE } from "@/site/config";
import { seo, trail } from "@/site/seo";

export const metadata = seo("/privacy", "Privacy policy", "What Hollyassist stores, who can see it, which companies help us run it, and how to have your information deleted.");

export default function Privacy() {
  return (
    <>
      <Facts data={trail(["Home", "/"], ["Privacy policy", "/privacy"])} />
      <Top title="Privacy policy"><p className="lead">In plain words. Last changed {LEGAL_DATE}.</p></Top>
      <div className="wrap prose legal">
        <h2>The short version</h2>
        <ul>
          <li>We store what you type so that your trip works, and nothing else.</li>
          <li>There are no ads and no tracking, and we don’t sell your information.</li>
          <li>Your family’s private checklist and personal expenses are never shown to other families.</li>
        </ul>
        <h2>What we store</h2>
        <ul>
          <li><b>Your account:</b> your email address, your name, and your password in a scrambled form that we can’t read.</li>
          <li><b>Your trips:</b> names, dates, families and how many adults and children are in them, checklists, expenses, payments marked as settled, notes, and stay details such as an address, wifi or key code, if you add them.</li>
          <li><b>Receipt photos,</b> if you add them. Hidden details, such as where a photo was taken, are removed.</li>
          <li><b>Security records:</b> a scrambled record of log-in and email attempts, used to stop abuse, and deleted after about a day.</li>
        </ul>
        <p>Like any website, our hosting company also keeps short technical logs, which can include your internet address.</p>
        <h2>Who can see it</h2>
        <ul>
          <li><b>People on your trip</b> see the shared parts: the families, the names of people in them, shared checklists and expenses, receipts on shared expenses, reports, notes and stay details. They never see your email address.</li>
          <li><b>Only your own family</b> sees its private checklist, its personal expenses and the receipts on them.</li>
          <li><b>The person who runs Hollyassist</b> can open a read-only page with each trip’s families, members and shared report, to give support. That page doesn’t show private checklists, personal expenses, receipts, notes, stay details or email addresses. Like the operator of any service, they can also reach the stored data when something has to be repaired.</li>
        </ul>
        <p>Anyone with a trip’s invite link can join it, so share it with care.</p>
        <h2>Companies that help us run it</h2>
        <ul>
          <li><b>Vercel</b> hosts the website and app, and stores receipt photos privately.</li>
          <li><b>Neon</b> hosts the database.</li>
          <li><b>Gmail</b> sends the codes for signing up, and receives messages from our contact form.</li>
          <li><b>Geoapify</b> receives an address you search for, and the location of your stay, to find it and the places nearby.</li>
          <li><b>Visual Crossing</b> receives the location and dates of your stay, to look up the weather.</li>
        </ul>
        <p>Geoapify and Visual Crossing are never sent your name, your notes, or any wifi or key details. These companies may process information outside your country. “Check on Google Maps” is an ordinary link, and Google learns about it only if you tap it.</p>
        <h2>Cookies</h2>
        <p>We use one cookie, which keeps you logged in. This website sets none of its own.</p>
        <h2>How long we keep it</h2>
        <p>We keep your account and trips until you delete your account, which you can do yourself in the app. <Link href="/help/delete-account">See how</Link>.</p>
        <ul>
          <li><b>Deleted for good:</b> your login, email address, name and templates, and any trip that nobody else has joined, with its receipt photos. Your family’s private checklist and personal expenses go too, unless someone else in your family still uses that trip.</li>
          <li><b>Kept for the other people on a trip:</b> what you shared there, such as expenses, receipts, payments, notes and stay details, because their totals depend on it. Your own name is replaced with “Former member”. Your family’s name stays, and so does anything you typed into shared notes.</li>
        </ul>
        <p>Deleted information can stay in our hosting companies’ backups for a short time before it is gone from there too.</p>
        <h2>Your choices</h2>
        <p>You can delete your account in the app at any time. You can also ask for a copy of your information, have it corrected, or have us delete your account for you. <Link href="/contact">Send us a message</Link> from the email address on your account and choose “My account or data”. We’ll reply within 30 days. If you’re unhappy with our answer, you can complain to the privacy regulator where you live. In Australia, that is the Office of the Australian Information Commissioner.</p>
        <h2>Children</h2>
        <p>Accounts are for adults, and for teenagers aged 16 or over. We store how many children a family has, and no details about them unless somebody types them in.</p>
        <h2>Changes</h2>
        <p>If we change this policy, we’ll update this page and the date at the top.</p>
      </div>
    </>
  );
}
