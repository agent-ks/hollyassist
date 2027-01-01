import Link from "next/link";
import { Top } from "@/site/components/parts";

export default function NotFound() {
  return <Top title="We can’t find that article"><div className="actions"><Link className="button" href="/help">Search the help centre</Link></div></Top>;
}
