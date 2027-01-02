"use client";
import { trackHeroButton } from "@/lib/analytics";

export const HeroButton = () => <a className="button" href="/signup" onClick={trackHeroButton}>Start a trip free</a>;
