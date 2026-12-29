import { LogIn } from "@/components/account";
import { safeNext } from "@/lib/options";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  return <LogIn next={safeNext((await searchParams).next)} />;
}
