import { STORES } from "../config";
import { Icon } from "./icons";

const Badge = ({ icon, store, url }: { icon: "phone" | "play"; store: string; url: string }) => {
  const inside = <><Icon name={icon} /><span><small>{url ? "Get it on the" : "Coming soon to the"}</small>{store}</span></>;
  return url ? <a className="badge" href={url}>{inside}</a> : <span className="badge soon">{inside}</span>;
};

/** Placeholders until the addresses are in site/config.ts. Then swap in the official badges, which the stores require. */
export const StoreBadges = () => (
  <div className="badges">
    <Badge icon="phone" store="App Store" url={STORES.apple} />
    <Badge icon="play" store="Google Play store" url={STORES.google} />
  </div>
);
