import Link from "next/link";
import { Facts, Top } from "@/site/components/parts";
import { AnalyticsSettings } from "@/components/consent";
import { CONTACT_EMAIL, LEGAL_DATE } from "@/site/config";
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
          <li>We store what you type so that your trip works.</li>
          <li>There are no ads, and we don’t sell your information.</li>
          <li>We use analytics only if you accept it. It never receives your expenses, names or trip details.</li>
          <li>Your family’s private checklist and personal expenses are never shown to other families.</li>
        </ul>
        <p>“We” means the people who run Hollyassist. You can write to us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or <Link href="/contact">send a message</Link>.</p>
        <h2>What we store, and why</h2>
        <ul>
          <li><b>Your account:</b> your email address, your name, and your password in a scrambled form that we can’t read. They let you log in on any device and get back in if you forget your password.</li>
          <li><b>Your trips:</b> names, dates, families and how many adults and children are in them, checklists, expenses, payments marked as settled, notes, and stay details such as an address, wifi or key code, if you add them. We use them to show your trip, work out who owes whom, and find the weather and places nearby.</li>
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
          <li><b>Neon</b> hosts the database, where your account and trips are stored.</li>
          <li><b>Gmail</b> sends the codes for signing up, and receives messages sent to us.</li>
          <li><b>Geoapify</b> receives an address you search for, and the location of your stay, to find it and the places nearby.</li>
          <li><b>Visual Crossing</b> receives the location and dates of your stay, to look up the weather.</li>
        </ul>
        <p>Geoapify and Visual Crossing are never sent your name, your notes, or any wifi or key details. All these companies may process information outside Australia. “Check on Google Maps” is an ordinary link, and Google learns about it only if you tap it.</p>
        <h2 id="analytics">Analytics</h2>
        <p>Analytics helps us see which parts are used and where people get stuck. <b>Nothing is loaded or sent until you tap “Accept”,</b> and everything works the same if you don’t.</p>
        <ul>
          <li><b>PostHog</b> covers this website and the app. It receives the kind of page opened, such as “a trip’s expenses”, and simple actions, such as “an expense was added”. With some actions it also receives the number of families, the way a cost was split, whether it was shared or personal, whether a receipt was attached, and whether it is your first trip or you first came through an invite. If you’re logged in, you are a random ID. Our PostHog data is stored in the European Union. <a href="https://posthog.com/privacy">PostHog’s privacy policy</a>.</li>
          <li><b>Google Analytics</b> covers only the public pages, such as this one and signing up. It never runs once you’re logged in, or on an invite. It receives the page opened, the name of the website you came from, taps on our main button, and that an account was created, but not whose. We’ve turned off its advertising features. <a href="https://policies.google.com/privacy">Google’s privacy policy</a>, and <a href="https://policies.google.com/technologies/partner-sites">how Google uses information from sites or apps that use our services</a>.</li>
        </ul>
        <p>Neither receives names, emails, trip or family names, addresses, amounts, notes, receipts, checklists, wifi or key codes, or invite links. As with any website, your device’s internet address and type of browser reach them when it connects. We’ve set PostHog not to store the internet address. Both may process information outside Australia.</p>
        <p>You can change your mind at any time. Saying no stops both straight away, and removes what they kept on your device.</p>
        <AnalyticsSettings className="button light" />
        <h2>Cookies and storage on your device</h2>
        <ul>
          <li><b>Always:</b> one cookie that keeps you logged in, and a note of your answer about analytics. While you sign up, the address your code was sent to is also remembered until you close the page.</li>
          <li><b>Only if you accept analytics:</b> a random ID in your browser’s storage for PostHog, and Google’s own cookies, whose names start with “_ga” and which can last up to two years.</li>
        </ul>
        <h2>How long we keep it</h2>
        <p>We keep your account and trips until you delete your account, which you can do yourself in the app. <Link href="/help/delete-account">See how</Link>.</p>
        <ul>
          <li><b>Deleted for good:</b> your login, email address, name and templates, and any trip that nobody else has joined, with its receipt photos. Your family’s private checklist and personal expenses go too, unless someone else in your family still uses that trip.</li>
          <li><b>Kept for the other people on a trip:</b> what you shared there, such as expenses, receipts, payments, notes and stay details, because their totals depend on it. Your own name is replaced with “Former member”. Your family’s name stays, and so does anything you typed into shared notes.</li>
        </ul>
        <p>PostHog keeps what it receives for about a year. Google Analytics keeps the details of visits for two months, and after that only totals, such as how many people opened a page. If you delete your account, counts already sent stay there under the random ID until then, and nothing with us links that ID to you any more.</p>
        <p>Deleted information can stay in our hosting companies’ backups for a short time before it is gone from there too.</p>
        <h2>Your choices</h2>
        <p>You can delete your account in the app at any time. You can also ask for a copy of your information, have it corrected, or have us delete your account for you. <Link href="/contact">Send us a message</Link> and choose “My account or data”, or write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Use the email address on your account, so that we know it’s you. We’ll reply within 30 days. If you’re unhappy with our answer, you can complain to the privacy regulator where you live. In Australia, that is the Office of the Australian Information Commissioner.</p>
        <h2>Children</h2>
        <p>Accounts are for adults, and for teenagers aged 16 or over. We store how many children a family has, and no details about them unless somebody types them in.</p>
        <h2>Changes</h2>
        <p>If we change this policy, we’ll update this page and the date at the top.</p>
      </div>
    </>
  );
}
