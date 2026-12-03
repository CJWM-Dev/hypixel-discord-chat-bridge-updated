// Renders the LeBron dunk GIF with a Minecraft skin face pasted over the head of the player being dunked on.
const fs = require("fs");
const path = require("path");
const Canvas = require("canvas");
const { GifReader } = require("omggif");
const { GIFEncoder, quantize, applyPalette } = require("gifenc");
// @ts-ignore
const { get } = require("axios");

const GIF_PATH = path.join(process.cwd(), "data", "dunk", "lebron.gif");
const GIF_URL = "https://media1.tenor.com/m/NUiK4ASZxR4AAAAd/lebron-james-lebron.gif";

// Output width in pixels (the source is 640 wide). Smaller = smaller file, Discord's upload limit is a few MB.
const OUTPUT_WIDTH = 400;

// Where the head of the player being dunked on (Bjelica) is, in source-GIF pixels (640x632).
// frame: [centerX, centerY, size, tilt in degrees]. Positions between keyframes are interpolated, and the
// face is hidden outside of the first and last keyframe (he walks out of shot after frame 27).
const HEAD_KEYFRAMES = {
  5: [640, 80, 58, 0],
  6: [598, 92, 58, 0],
  7: [562, 112, 60, 0],
  8: [521, 137, 60, 0],
  9: [490, 187, 60, 0],
  10: [455, 237, 60, 0],
  11: [452, 274, 58, 5],
  12: [429, 317, 58, 10],
  13: [405, 361, 58, 10],
  14: [398, 410, 58, 10],
  15: [420, 405, 58, 10],
  16: [398, 445, 58, 10],
  17: [375, 478, 58, 20],
  18: [350, 519, 58, 25],
  19: [367, 544, 58, 30],
  20: [344, 550, 56, 30],
  22: [434, 424, 56, 0],
  23: [526, 256, 56, 0],
  24: [550, 216, 56, 0],
  25: [590, 220, 56, 0],
  26: [604, 198, 56, 0],
  27: [634, 232, 56, 0]
};

// Frames where the face is left off because something (the ball) is covering the head anyway.
const HIDDEN_FRAMES = new Set([21]);

const keyframeNumbers = Object.keys(HEAD_KEYFRAMES)
  .map(Number)
  .sort((a, b) => a - b);

/**
 * @param {number} frame
 * @returns {number[] | null} [x, y, size, tilt] or null when the head is out of shot
 */
function headAt(frame) {
  const first = keyframeNumbers[0];
  const last = keyframeNumbers[keyframeNumbers.length - 1];
  if (frame < first || frame > last || HIDDEN_FRAMES.has(frame)) return null;

  for (let i = 0; i < keyframeNumbers.length - 1; i++) {
    const a = keyframeNumbers[i];
    const b = keyframeNumbers[i + 1];
    if (frame >= a && frame <= b) {
      const t = (frame - a) / (b - a);
      return HEAD_KEYFRAMES[a].map((value, index) => value + t * (HEAD_KEYFRAMES[b][index] - value));
    }
  }

  return HEAD_KEYFRAMES[last];
}

/**
 * Decodes the GIF, scaled down. Nothing is cached: the frames only live for the duration of one render and
 * are garbage collected afterwards, so the bot doesn't hold on to them between commands.
 */
async function loadFrames() {
  if (!fs.existsSync(GIF_PATH)) {
    const { data } = await get(GIF_URL, { responseType: "arraybuffer", headers: { "User-Agent": "Mozilla/5.0" } });
    fs.mkdirSync(path.dirname(GIF_PATH), { recursive: true });
    fs.writeFileSync(GIF_PATH, data);
  }

  const reader = new GifReader(fs.readFileSync(GIF_PATH));
  const scale = OUTPUT_WIDTH / reader.width;
  const width = OUTPUT_WIDTH;
  const height = Math.round(reader.height * scale);

  const full = new Uint8ClampedArray(reader.width * reader.height * 4);
  const source = Canvas.createCanvas(reader.width, reader.height);
  const sourceCtx = source.getContext("2d");
  const scaled = Canvas.createCanvas(width, height);
  const scaledCtx = scaled.getContext("2d");

  const frames = [];
  const delays = [];
  for (let i = 0; i < reader.numFrames(); i++) {
    reader.decodeAndBlitFrameRGBA(i, full);
    sourceCtx.putImageData(new Canvas.ImageData(full.slice(), reader.width, reader.height), 0, 0);
    scaledCtx.drawImage(source, 0, 0, width, height);
    // getImageData gives RGBA (toBuffer("raw") would be BGRA)
    frames.push(Buffer.from(scaledCtx.getImageData(0, 0, width, height).data));
    delays.push(Math.max(reader.frameInfo(i).delay * 10, 20));
  }

  return { frames, delays, width, height, scale };
}

/**
 * @param {string} uuid
 * @param {string} username
 * @returns {Promise<Canvas.Image>}
 */
async function loadFace(uuid, username) {
  const urls = [`https://mc-heads.net/avatar/${uuid}/64`, `https://crafatar.com/avatars/${uuid}?size=64&overlay`, `https://minotar.net/helm/${username}/64.png`];

  for (const url of urls) {
    try {
      return await Canvas.loadImage(url);
    } catch (error) {
      // try the next service
    }
  }

  throw "Couldn't fetch that player's skin. Please try again later.";
}

/**
 * Renders the dunk GIF with the player's skin face on the defender's head.
 * @param {string} uuid
 * @param {string} username
 * @returns {Promise<Buffer>} the GIF
 */
async function renderDunk(uuid, username) {
  const { frames, delays, width, height, scale } = await loadFrames();
  const face = await loadFace(uuid, username);

  const canvas = Canvas.createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false; // keep the skin pixelated

  const encoder = GIFEncoder();
  for (let i = 0; i < frames.length; i++) {
    ctx.putImageData(new Canvas.ImageData(new Uint8ClampedArray(frames[i]), width, height), 0, 0);

    const head = headAt(i);
    if (head) {
      const [x, y, size, tilt] = head;
      ctx.save();
      ctx.translate(x * scale, y * scale);
      ctx.rotate((tilt * Math.PI) / 180);
      ctx.drawImage(face, (-size * scale) / 2, (-size * scale) / 2, size * scale, size * scale);
      ctx.restore();
    }

    const { data } = ctx.getImageData(0, 0, width, height);
    const palette = quantize(data, 256);
    encoder.writeFrame(applyPalette(data, palette), width, height, { palette, delay: delays[i] });
  }

  encoder.finish();
  return Buffer.from(encoder.bytes());
}

module.exports = { renderDunk };
