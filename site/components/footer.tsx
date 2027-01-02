import Link from "next/link";
import { AnalyticsSettings } from "@/components/consent";
import { Logo } from "./logo";
import { StoreBadges } from "./store-badges";

const COLUMNS: [string, [string, string][]][] = [
  ["Product", [["Features", "/features"], ["How it works", "/#how"], ["Pricing", "/pricing"], ["Get the app", "/#get"]]],
  ["Help", [["Help centre", "/help"], ["Create a trip", "/help/create-a-trip"], ["Split an expense", "/help/add-an-expense"], ["Contact us", "/contact"]]],
  ["Hollyassist", [["About", "/about"], ["Privacy policy", "/privacy"], ["Terms of use", "/terms"]]],
];

export const Footer = () => (
  <footer className="footer">
    <div className="wrap">
      <div className="footer-top">
        <div className="footer-about">
          <Link href="/" aria-label="Hollyassist home"><Logo /></Link>
          <p>The shared trip planner for families who go away together.</p>
          <StoreBadges />
        </div>
        {COLUMNS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <ul>{links.map(([name, href]) => <li key={href}><Link href={href}>{name}</Link></li>)}{title === "Hollyassist" && <li><AnalyticsSettings /></li>}</ul>
          </nav>
        ))}
        <nav aria-label="Your account">
          <h2>Your account</h2>
          <ul><li><a href="/login">Log in</a></li><li><a href="/signup">Sign up free</a></li><li><a href="/trips">My trips</a></li></ul>
        </nav>
      </div>
      <div className="footer-end">
        <p>© {new Date().getFullYear()} Hollyassist</p>
        <p>
          <a href="https://www.visualcrossing.com/">Weather data provided by Visual Crossing Weather</a> · <a href="https://www.geoapify.com/">Powered by Geoapify</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
        </p>
      </div>
    </div>
  </footer>
);
