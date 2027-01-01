import type { MetadataRoute } from "next";

/** Makes the app open full screen, with its own icon, from a phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Hollyassist",
    short_name: "Hollyassist",
    description: "Plan family trips together: checklists, shared costs and who owes whom.",
    start_url: "/trips",
    scope: "/",
    display: "standalone",
    background_color: "#f3f6f4",
    theme_color: "#17513f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android cuts its own shape, so the picture stays inside the middle of the square.
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
