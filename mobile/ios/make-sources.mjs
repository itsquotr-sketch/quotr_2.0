// Builds padded icon and splash sources from the brand mark (run before `npm run assets`).
import sharp from "sharp";
const SRC = "../../public/branding/quotr-icon-black.png";
const BG = { r: 244, g: 241, b: 234, alpha: 1 }; // #F4F1EA
async function compose(out, canvas, markSize) {
  const mark = await sharp(SRC).resize(markSize, markSize, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await sharp({ create: { width: canvas, height: canvas, channels: 4, background: BG } })
    .composite([{ input: mark, gravity: "center" }])
    .flatten({ background: BG })
    .png()
    .toFile(out);
  console.log("wrote", out);
}
await compose("assets/icon-only.png", 1024, 640);   // ~62%: clear of the rounded corners
await compose("assets/splash.png", 2732, 520);      // small centred mark
await compose("assets/splash-dark.png", 2732, 520);
