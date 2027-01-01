import Link from "next/link";

/** Turns **bold** and [words](link) into markup. */
export const Rich = ({ text }: { text: string }) =>
  text.split(/(\*\*.+?\*\*|\[.+?\]\(.+?\))/).map((part, i) => {
    if (part.startsWith("**")) return <b key={i}>{part.slice(2, -2)}</b>;
    const link = part.match(/^\[(.+?)\]\((.+?)\)$/);
    return link ? <Link key={i} href={link[2]}>{link[1]}</Link> : part;
  });
