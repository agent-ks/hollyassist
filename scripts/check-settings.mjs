// Runs first in the Vercel build. Without working email settings nobody could sign up, so it stops the build and the
// version that is already online stays in place.
import { mailbox } from "../lib/email-transport.mjs";

const stop = (message) => {
  console.error(`${message} See “Set up the email that sends codes” in docs/DEPLOY.md.`);
  process.exit(1);
};

/** Never stops the build: without a working key, addresses are saved as typed and everything else still works. */
async function checkGeoapify() {
  const apiKey = process.env.GEOAPIFY_API_KEY?.trim();
  const help = "See “Set up address search and places” in docs/DEPLOY.md.";
  if (!apiKey) return console.warn(`GEOAPIFY_API_KEY is not set, so address search and places are off. ${help}`);
  const url = `https://api.geoapify.com/v1/geocode/autocomplete?${new URLSearchParams({ text: "Sydney", limit: "1", format: "json", apiKey })}`;
  const status = await fetch(url, { signal: AbortSignal.timeout(10_000) }).then((res) => res.status, () => 0);
  if (status === 200) console.log("Geoapify key works.");
  else if (status === 401 || status === 403) console.warn(`Geoapify refused GEOAPIFY_API_KEY, so address search and places are off. ${help}`);
  else console.warn("Geoapify couldn't be reached to check its key:", status);
}

/** Never stops the build: without a working key, the app uses another source or shows no weather. */
async function checkWeather() {
  const key = process.env.VISUAL_CROSSING_API_KEY?.trim();
  const help = "See “Set up the weather” in docs/DEPLOY.md.";
  if (!key) return console.warn(`VISUAL_CROSSING_API_KEY is not set, so weather comes from Open-Meteo, which is only for free apps. ${help}`);
  const url = `https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline/Sydney/today?${new URLSearchParams({ include: "days", elements: "tempmax", key })}`;
  const status = await fetch(url, { signal: AbortSignal.timeout(10_000) }).then((res) => res.status, () => 0);
  if (status === 200) console.log("Weather key works.");
  else if (status === 401 || status === 403) console.warn(`Visual Crossing refused VISUAL_CROSSING_API_KEY, so weather is off. ${help}`);
  else console.warn("Visual Crossing couldn't be reached to check its key:", status);
}

if (process.env.VERCEL_ENV === "production") {
  const box = mailbox();
  if (!box) stop("EMAIL_ADDRESS and EMAIL_APP_PASSWORD must both be set.");
  try {
    await box.transport.verify();
    console.log("Email settings work.");
  } catch (error) {
    if (error.code === "EAUTH") stop("The mailbox refused EMAIL_ADDRESS or EMAIL_APP_PASSWORD.");
    // A passing network fault shouldn't block a release.
    console.warn("The mailbox couldn't be reached to check it:", error.code);
  }
  await checkGeoapify();
  await checkWeather();
  // Connected to the project by Vercel. Without it, the "Attach receipt" button is hidden and everything else works.
  if (process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN) console.log("Receipt photo storage is connected.");
  else console.warn("No storage is connected, so receipt photos are off. See “Set up storage for receipt photos” in docs/DEPLOY.md.");
}
