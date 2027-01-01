import type { ReactNode } from "react";

/** Made again for each page, which plays the short entrance. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="enter">{children}</div>;
}
