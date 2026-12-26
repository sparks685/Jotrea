import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { checkSheet } from "./readiness.mjs";

const { JSDOM } = createRequire(
  new URL("../../artifacts/jotrea/package.json", import.meta.url),
)("jsdom");
const bloom = `
  <section class="jb-top"><div class="jb-joti"><img src="/images/bloom/pillbox.webp"></div>
  <div class="jb-box"></div><div class="jb-panel-head"></div><button class="jb-slot is-in"></button></section>
  <section class="jb-garden"><h2 id="jb-garden-title"></h2><img src="/images/bloom/garden.webp"></section>`;
const content = [
  bloom,
  '<div id="dose-countdown"><button data-testid="log-dose-btn"></button></div>',
  bloom,
  '<h1>Weight</h1><svg><path class="recharts-line-curve"/></svg>',
  '<h1>Visit Notes</h1><a data-testid="link-note-demo"></a>',
  '<h1>Provider Visit Summary</h1><section data-testid="card-visit-summary"></section>',
];

// Use real selectors and the sheet markup. jsdom needs stand-ins for layout and decoding.
function fixture(t) {
  const sheet = new JSDOM(
    readFileSync(new URL("capture.html", import.meta.url)),
    { url: "http://localhost/capture.html" },
  );
  t.after(() => sheet.window.close());
  function layout(view) {
    view.Element.prototype.getBoundingClientRect = function () {
      return new view.DOMRect(0, Number(this.dataset.top || 0), 100, 100);
    };
    view.Element.prototype.checkVisibility = function () {
      return !this.hidden;
    };
  }
  layout(sheet.window);
  const doc = sheet.window.document;
  const frames = [...doc.querySelectorAll("iframe")].map((frame, i) => {
    const route = ["/", "/", "/", "/weight", "/visit-notes", "/visit-summary"][
      i
    ];
    const page = new JSDOM(content[i], { url: `http://localhost${route}` });
    t.after(() => page.window.close());
    layout(page.window);
    const child = page.window.document;
    child.documentElement.dataset.screen = new URL(frame.src).searchParams.get(
      "screen",
    );
    Object.defineProperty(frame, "contentDocument", { value: child });
    for (const img of child.images) {
      Object.defineProperties(img, {
        complete: { value: true },
        naturalWidth: { value: 460 },
        naturalHeight: { value: 460 },
      });
      img.decode = async () => {};
    }
    return child;
  });
  return { doc, frames };
}

test("all six screens with decoded artwork pass", async (t) => {
  const { doc } = fixture(t);
  await checkSheet(doc);
});

test("missing pillbox artwork blocks capture", async (t) => {
  const { doc, frames } = fixture(t);
  frames[0].querySelector(".jb-joti img").remove();
  await assert.rejects(checkSheet(doc), /Frame 1 .*Missing Joti pillbox/);
});

test("an HTML fallback instead of the garden image fails decoding", async (t) => {
  const { doc, frames } = fixture(t);
  frames[2].querySelector(".jb-garden img").decode = async () => {
    throw Error("Invalid image");
  };
  await assert.rejects(checkSheet(doc), /Frame 3 .*Cannot decode Joti garden/);
});

test("wrong Home variants and wrong content at the right URL fail", async (t) => {
  const { doc, frames } = fixture(t);
  frames[1].body.insertAdjacentHTML("beforeend", bloom);
  await assert.rejects(checkSheet(doc), /Bloom must be hidden/);
  frames[1].body.innerHTML = content[1];
  const head = frames[2].querySelector(".jb-panel-head");
  head.dataset.top = "450";
  await assert.rejects(checkSheet(doc), /Garden not scrolled/);
  head.dataset.top = "0";
  frames[4].body.innerHTML = content[5];
  await assert.rejects(checkSheet(doc), /Frame 5 .*Visit Notes/);
});

test("visible overlays block the sheet and nested frames", async (t) => {
  const { doc, frames } = fixture(t);
  doc.body.insertAdjacentHTML(
    "beforeend",
    '<div id="replit-dev-banner"></div>',
  );
  await assert.rejects(checkSheet(doc), /Development overlay/);
  doc.getElementById("replit-dev-banner").hidden = true;
  await checkSheet(doc);
  frames[3].body.append(frames[3].createElement("vite-error-overlay"));
  await assert.rejects(checkSheet(doc), /Frame 4 .*Development overlay/);
});
