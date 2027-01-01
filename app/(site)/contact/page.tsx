import Link from "next/link";
import { ContactForm } from "@/site/components/contact-form";
import { Facts, Top } from "@/site/components/parts";
import { seo, trail } from "@/site/seo";

export const metadata = seo("/contact", "Contact and support", "Ask a question, report a problem or suggest an idea for Hollyassist. Send us a message and we’ll reply by email.");

export default function Contact() {
  return (
    <>
      <Facts data={trail(["Home", "/"], ["Contact", "/contact"])} />
      <Top title="Talk to us"><p className="lead">Questions, problems and ideas are all welcome. We reply by email.</p></Top>
      <section className="band">
        <div className="wrap contact">
          <ContactForm />
          <aside>
            <h2>Quick answers</h2>
            <ul>
              <li><Link href="/help/password-and-codes">I can’t log in, or my code hasn’t arrived</Link></li>
              <li><Link href="/help/join-a-trip">I can’t join a trip</Link></li>
              <li><Link href="/help/settle-up">How does it work out who owes whom?</Link></li>
              <li><Link href="/help/who-can-see-what">Who can see my information?</Link></li>
            </ul>
            <p className="tip">Please don’t send passwords, codes or invite links. We’ll never ask for them.</p>
          </aside>
        </div>
      </section>
    </>
  );
}
