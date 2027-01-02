import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Consent } from "@/components/consent";
import { PageViews } from "@/components/page-views";
import { Footer } from "./components/footer";
import { Header } from "./components/header";
import { Motion } from "./components/motion";
import { Pointer } from "./components/pointer";
import "./site.css";

// Kept with the site, so that no visitor's phone has to ask another company for it.
const figtree = localFont({ src: "./fonts/figtree-latin-wght-normal.woff2", weight: "300 900", variable: "--figtree", display: "swap" });

export const Shell = ({ children }: { children: ReactNode }) => (
  <html lang="en-AU" className={figtree.variable} data-scroll-behavior="smooth">
    <body>
      <a className="skip" href="#main">Skip to the page</a>
      <Consent />
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <Motion />
      <Pointer />
      <PageViews />
    </body>
  </html>
);
