"use strict";
const $ = (id) => document.getElementById(id);
const SIZE = 1080;
const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const CARD = { left: 165, width: 790, photo: 140, gap: 60, maxText: 56, minText: 28, margin: 100 };
const KEY = "quote-images";

const canvas = $("canvas"), ctx = canvas.getContext("2d");
let photo = null;      // the loaded <img>
let photoData = null;  // the same image as a data URL, so it's remembered next time

/* ---------- reading the form ---------- */
const cleanHandle = (v) => { const h = v.trim().replace(/^@+/, "").replace(/\s+/g, ""); return h ? "@" + h : ""; };
const read = () => ({ name: $("name").value.trim(), handle: cleanHandle($("handle").value), words: $("words").value, tick: $("tick").checked });

function remember() {
  try { localStorage.setItem(KEY, JSON.stringify({ name: $("name").value, handle: $("handle").value, words: $("words").value, tick: $("tick").checked, photo: photoData })); } catch { /* private mode or full: carry on without saving */ }
}

/* ---------- drawing ---------- */
const widthOf = (text, font) => { ctx.font = font; return ctx.measureText(text).width; };

// Your line breaks are kept, long lines wrap, and the text shrinks when there's a lot to say.
function layout(words) {
  const paragraphs = words.replace(/\r/g, "").trim().split("\n").map((p) => p.trim());
  const room = SIZE - CARD.margin * 2 - CARD.photo - CARD.gap;
  for (let size = CARD.maxText; ; size -= 2) {
    const font = `500 ${size}px ${FONT}`;
    const lines = [];
    let gap = false;
    for (const paragraph of paragraphs) {
      if (!paragraph) { gap = lines.length > 0; continue; }
      for (const text of wrap(paragraph, font)) { lines.push({ text, gap }); gap = false; }
    }
    const height = lines.reduce((sum, l) => sum + size * (l.gap ? 2.1 : 1.5), 0);
    if (height <= room || size <= CARD.minText) return { size, font, lines, height, tooLong: height > room };
  }
}
function wrap(paragraph, font) {
  const lines = [];
  let line = "";
  for (let word of paragraph.split(/\s+/)) {
    const joined = line ? line + " " + word : word;
    if (widthOf(joined, font) <= CARD.width) { line = joined; continue; }
    if (line) lines.push(line);
    while (widthOf(word, font) > CARD.width) {   // one very long word, such as a link
      const chars = [...word];
      let n = chars.length - 1;
      while (n > 1 && widthOf(chars.slice(0, n).join(""), font) > CARD.width) n--;
      lines.push(chars.slice(0, n).join(""));
      word = chars.slice(n).join("");
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}
function fitOneLine(text, weight, max, min, width) {
  let size = max;
  while (size > min && widthOf(text, `${weight} ${size}px ${FONT}`) > width) size -= 2;
  let shown = text;
  const font = `${weight} ${size}px ${FONT}`;
  while (shown.length > 1 && widthOf(shown === text ? text : shown + "…", font) > width) shown = [...shown].slice(0, -1).join("");
  return { text: shown === text ? text : shown + "…", size, font };
}
function put(text, x, y, font, color) { ctx.font = font; ctx.fillStyle = color; ctx.fillText(text, x, y); }

function drawTick(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, d = i % 2 ? r * 0.86 : r * 1.06; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  ctx.closePath(); ctx.fillStyle = "#1D9BF0"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 7.5, y + 0.5); ctx.lineTo(x - 2.5, y + 6); ctx.lineTo(x + 8, y - 5.5);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 4.5; ctx.lineCap = ctx.lineJoin = "round"; ctx.stroke();
}

function draw() {
  const { name, handle, words, tick } = read();
  const hasWords = !!words.trim();
  const body = layout(hasWords ? words : "Your words will show up here.");
  const r = CARD.photo / 2;
  const top = Math.max(CARD.margin, (SIZE - CARD.photo - CARD.gap - body.height) / 2);
  const cx = CARD.left + r, cy = top + r;

  ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, SIZE, SIZE);

  // photo, or initials until there is one
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  if (photo) ctx.drawImage(photo, cx - r, cy - r, r * 2, r * 2);
  else {
    ctx.fillStyle = "#2F3336"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); ctx.textAlign = "center";
    put(name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0].toUpperCase()).join(""), cx, cy + 17, `700 48px ${FONT}`, "#fff"); ctx.textAlign = "start";
  }
  ctx.restore();

  // name, tick and username
  const x = cx + r + 28, room = SIZE - x - 130;
  const who = fitOneLine(name || "Your name", 700, 54, 32, room);
  const nameY = handle ? cy - 10 : cy + who.size * 0.35;
  put(who.text, x, nameY, who.font, name ? "#fff" : "#8B9095");
  if (tick) drawTick(x + widthOf(who.text, who.font) + 36, nameY - who.size * 0.35, 19);
  if (handle) { const h = fitOneLine(handle, 300, 38, 26, room); put(h.text, x, cy + 43, h.font, "#D5D8DB"); }

  // the words
  let y = top + CARD.photo + CARD.gap;
  for (const line of body.lines) {
    if (line.gap) y += body.size * 0.6;
    put(line.text, CARD.left, y + body.size * 1.05, body.font, hasWords ? "#fff" : "#8B9095");
    y += body.size * 1.5;
  }

  const tooLong = hasWords && body.tooLong;
  $("save").disabled = !hasWords || !name || tooLong;
  $("note").textContent = tooLong ? "That's too much for one picture. Trim it a little."
    : !name && !hasWords ? "Add your name and your words to save it." : !name ? "Add your name to save it." : !hasWords ? "Add your words to save it." : "";
}

/* ---------- photo ---------- */
const loadImage = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });

function showPhoto() {
  $("thumb").hidden = $("photoRemove").hidden = !photo;
  if (photo) $("thumb").src = photoData; else $("thumb").removeAttribute("src");
  $("photoText").textContent = photo ? "Change image" : "Choose an image";
}
async function choosePhoto(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {   // crop to a square from the middle, small enough to remember
    const im = await loadImage(url), side = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement("canvas");
    c.width = c.height = 400;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 400, 400);
    g.drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, 0, 0, 400, 400);
    photoData = c.toDataURL("image/jpeg", 0.9); photo = await loadImage(photoData);
    showPhoto(); draw(); remember();
  } catch { $("note").textContent = "Couldn't read that image. Try a JPG or PNG."; }
  finally { URL.revokeObjectURL(url); $("photo").value = ""; }
}

/* ---------- saving ---------- */
async function save() {
  draw(); if ($("save").disabled) return;
  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
  if (!blob) { $("note").textContent = "Couldn't make the image. Try again."; return; }
  const slug = read().words.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "") || "quote";
  const file = new File([blob], slug + ".png", { type: "image/png" });
  // on a phone the share sheet is the way into the photo library
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  $("note").textContent = "Saved to your downloads.";
}

/* ---------- start ---------- */
$("form").addEventListener("submit", (e) => e.preventDefault());
$("form").addEventListener("input", (e) => { if (e.target.id !== "photo") { draw(); remember(); } });
$("handle").addEventListener("blur", () => { $("handle").value = cleanHandle($("handle").value); remember(); });
$("photo").addEventListener("change", (e) => choosePhoto(e.target.files[0]));
$("photoRemove").addEventListener("click", () => { photo = photoData = null; showPhoto(); draw(); remember(); });
$("save").addEventListener("click", save);

(async () => {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing saved */ }
  if (saved) {
    for (const k of ["name", "handle", "words"]) if (typeof saved[k] === "string") $(k).value = saved[k];
    $("tick").checked = !!saved.tick;
  }
  draw();
  if (typeof saved?.photo === "string" && saved.photo.startsWith("data:image/")) {
    try { const im = await loadImage(saved.photo); if (!photo) { photo = im; photoData = saved.photo; showPhoto(); draw(); } } catch { /* skip a broken photo */ }
  }
})();
