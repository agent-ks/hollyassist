import path from "node:path";
import PDFDocument from "pdfkit";
import { SITE_URL } from "@/site/config";
import type { Row, Summary } from "./summary";

const font = (weight: string) => path.join(process.cwd(), "assets/fonts", `NotoSans-${weight}.ttf`);
const INK = "#1c2723";
const QUIET = "#55625d";
const GREEN = "#17513f";
const LINE = "#d3dbd7";
const MARGIN = 48;
/** The green of the app's icon. */
const BRAND = "#0f5a45";
const BAND = 64;

/**
 * Draws a summary as an A4 document. One column of large text, so that it can also be read on a phone without moving it
 * sideways.
 */
export async function summaryPdf(summary: Summary): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4", margin: MARGIN, bufferPages: true, font: font("Regular"), lang: "en",
    info: { Title: `${summary.title}: trip summary`, Author: "Hollyassist", Creator: "Hollyassist" },
  });
  const parts: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (part: Buffer) => parts.push(part));
    doc.on("end", () => resolve(Buffer.concat(parts)));
    doc.on("error", reject);
  });
  doc.registerFont("normal", font("Regular"));
  doc.registerFont("bold", font("Bold"));

  const width = doc.page.width - MARGIN * 2;
  // Room for the page number below it.
  const bottom = doc.page.height - MARGIN - 16;
  let y = BAND + 28;
  const set = (weight: "normal" | "bold", size: number, color = INK) => doc.font(weight).fontSize(size).fillColor(color);
  const newPage = () => {
    doc.addPage();
    y = MARGIN;
  };
  const write = (text: string, gap = 0) => {
    const height = doc.heightOfString(text, { width });
    doc.text(text, MARGIN, y, { width });
    y += height + gap;
  };

  const rowSize = ({ text, amount, under = [], strong }: Row) => {
    set("bold", 13);
    const amountWidth = amount ? Math.min(width / 2, doc.widthOfString(amount) + 2) : 0;
    const textWidth = width - amountWidth - (amount ? 16 : 0);
    set(strong || amount || under.length ? "bold" : "normal", 13);
    const head = Math.max(doc.heightOfString(text, { width: textWidth }), 18);
    set("normal", 11.5);
    return { amountWidth, textWidth, head, height: 7 + head + under.reduce((sum, line) => sum + doc.heightOfString(line, { width }) + 1, 0) + 7 };
  };
  const drawRow = (row: Row) => {
    const { amountWidth, textWidth, head, height } = rowSize(row);
    if (y + height > bottom) newPage();
    const { text, amount, under = [], strong } = row;
    const end = y + height;
    y += 7;
    set(strong || amount || under.length ? "bold" : "normal", 13, strong ? GREEN : INK).text(text, MARGIN, y, { width: textWidth });
    if (amount) set("bold", 13, strong ? GREEN : INK).text(amount, MARGIN + width - amountWidth, y, { width: amountWidth, align: "right" });
    y += head;
    set("normal", 11.5, QUIET);
    for (const line of under) write(line, 1);
    y = end;
    doc.moveTo(MARGIN, y).lineTo(MARGIN + width, y).lineWidth(0.5).strokeColor(LINE).stroke();
  };

  // The app's name across the top of the first page.
  doc.rect(0, 0, doc.page.width, BAND).fill(BRAND);
  drawLogo(doc, MARGIN, 16, 32, "#fff", "#ffc233");
  set("bold", 19, "#fff").text("Hollyassist", MARGIN + 41, 19, { lineBreak: false, link: SITE_URL });
  set("normal", 12, "#fff").text("Trip summary", MARGIN, 24, { width, align: "right", lineBreak: false });

  set("bold", 24, GREEN);
  write(printable(summary.title), 4);
  set("normal", 13, QUIET);
  for (const line of summary.intro) write(printable(line), 1);
  if (summary.warning) {
    y += 10;
    set("bold", 13);
    const height = doc.heightOfString(summary.warning, { width: width - 24 }) + 16;
    doc.roundedRect(MARGIN, y, width, height, 6).fill("#fdf0d5");
    set("bold", 13, "#7a4a00").text(summary.warning, MARGIN + 12, y + 8, { width: width - 24 });
    y += height;
  }

  for (const section of summary.sections) {
    const rows = section.rows.map((r) => ({ ...r, text: printable(r.text), under: r.under?.map(printable) }));
    // A heading is never left alone at the end of a page.
    if (section.newPage || y + 60 + rowSize(rows[0]).height > bottom) newPage();
    else y += 22;
    set("bold", 16, GREEN);
    write(printable(section.title), 2);
    if (section.note) {
      set("normal", 11.5, QUIET);
      write(section.note, 2);
    }
    rows.forEach(drawRow);
  }

  const { count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page++) {
    doc.switchToPage(page);
    // Otherwise writing this low would start another page.
    doc.page.margins.bottom = 0;
    const top = doc.page.height - MARGIN;
    drawLogo(doc, MARGIN, top, 13, BRAND, "#ffb21f");
    set("normal", 9.5, QUIET).text("Made with Hollyassist", MARGIN + 18, top, { lineBreak: false, link: SITE_URL });
    doc.text(`Page ${page + 1} of ${count}`, MARGIN, top, { width, align: "right", lineBreak: false });
  }
  doc.end();
  return done;
}

/** The drawing in app/icon.svg without its square. Its sun is on the right. */
function drawLogo(doc: PDFKit.PDFDocument, x: number, y: number, height: number, colour: string, sun: string) {
  doc.save().translate(x, y).scale(height / 664).translate(-232, -208);
  doc.lineCap("round").strokeColor(colour);
  doc.path("M300 800V520M724 800V520").lineWidth(136).stroke();
  doc.path("M300 560C370 690 654 690 724 560").lineWidth(112).stroke();
  doc.circle(300, 302, 92).fill(colour);
  doc.circle(724, 302, 92).fill(sun);
  doc.restore();
}

/** The fonts have Latin, Greek, Cyrillic and Devanagari letters. Emoji are left out, rather than shown as empty boxes. */
const printable = (text: string) => text.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]/gu, "").replace(/ {3,}/g, "  ").trim() || "–";
