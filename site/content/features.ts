import type { IconName } from "../components/icons";

export type Feature = { icon: IconName; title: string; text: string };

export const FEATURE_GROUPS: { id: string; title: string; intro: string; features: Feature[] }[] = [
  {
    id: "plan",
    title: "Plan it together",
    intro: "One trip, every family, and one link to join.",
    features: [
      { icon: "link", title: "Invite by link", text: "Send one private link to the group chat. Each person picks their family and they’re in." },
      { icon: "home", title: "Stay details", text: "Address, check-in times, wifi and key codes in one place that every family can open." },
      { icon: "sun", title: "Weather for your dates", text: "See what the weather is usually like when you book, then the real forecast as the trip gets close." },
      { icon: "pin", title: "What’s nearby", text: "The nearest groceries, gas stations and restaurants, with the drive time and opening hours where they’re listed." },
      { icon: "note", title: "Trip notes", text: "Keep the booking reference and anything else the group needs to know." },
      { icon: "copy", title: "Trip templates", text: "Save a trip’s families and checklists, and start next year’s trip from them." },
    ],
  },
  {
    id: "pack",
    title: "Pack without doubling up",
    intro: "Everybody sees what’s done and who’s bringing what.",
    features: [
      { icon: "check", title: "Shared checklists", text: "Add an item once and every family can see it and tick it off." },
      { icon: "lock", title: "Private family lists", text: "Keep your own family’s list to yourself. Nobody outside your family sees it, not even the organiser." },
      { icon: "return", title: "A list for going home", text: "Bins, dishwasher, phone chargers. The return list appears when it’s time to leave." },
      { icon: "bag", title: "Who’s bringing it", text: "Put a family’s name beside the cool box, and avoid turning up with three." },
      { icon: "spark", title: "Useful suggestions", text: "Rain on the way? You’ll be offered rain jackets, for the right number of people." },
      { icon: "tap", title: "One-tap starter list", text: "Passports, medicines, chargers and the other things people forget, added in one go." },
    ],
  },
  {
    id: "split",
    title: "Split the costs fairly",
    intro: "Type the amount and what it was for. The rest is filled in.",
    features: [
      { icon: "split", title: "Six ways to split", text: "Equally, between some families, per person, kids only, one person, or your own percentages and amounts." },
      { icon: "swap", title: "Who pays whom", text: "A short list of payments that settles everything, with nobody paying back and forth." },
      { icon: "camera", title: "Receipt photos", text: "Snap the receipt and it stays with the expense. Only people on the trip can open it." },
      { icon: "user", title: "Personal expenses", text: "Record what your family spent on itself. It stays private and never changes what anyone owes." },
      { icon: "coin", title: "16 currencies", text: "Use Australian, New Zealand, US or Singapore dollars, pounds, euros and ten more. One for each trip." },
      { icon: "done", title: "Settle up", text: "Tap once when a payment is made. Paid a different amount? Enter that, and the balance follows." },
    ],
  },
  {
    id: "report",
    title: "See where the money went",
    intro: "Clear enough to screenshot for someone without the app.",
    features: [
      { icon: "report", title: "A report on one screen", text: "The trip total, what each family paid, and who owes whom. Tap any figure to see the expenses behind it." },
      { icon: "pdf", title: "Trip summary as a PDF", text: "Send it through WhatsApp or any other app. Your personal expenses appear only in your own family’s copy." },
      { icon: "calendar", title: "My year", text: "What a year of trips cost your family, trip by trip, beside what each whole trip cost." },
      { icon: "send", title: "Send as a message", text: "Share who pays whom as a plain message in the family chat." },
    ],
  },
];

export const FEATURE_COUNT = FEATURE_GROUPS.reduce((sum, g) => sum + g.features.length, 0);
