const screens = [
  ["Bloom", "/", ".jb-box", ".jb-slot.is-in"],
  ["Dose tracker", "/", "#dose-countdown", '[data-testid="log-dose-btn"]'],
  ["Garden", "/", ".jb-panel-head", ".jb-slot.is-in", "#jb-garden-title"],
  ["Weight", "/weight", "h1", ".recharts-line-curve"],
  ["Visit Notes", "/visit-notes", "h1", '[data-testid^="link-note-"]'],
  [
    "Provider Visit Summary",
    "/visit-summary",
    "h1",
    '[data-testid="card-visit-summary"]',
  ],
];

function visible(node) {
  if (!node) return false;
  const view = node.ownerDocument.defaultView;
  const rect = node.getBoundingClientRect();
  if (
    !rect.width ||
    !rect.height ||
    rect.bottom <= 0 ||
    rect.right <= 0 ||
    rect.top >= view.innerHeight ||
    rect.left >= view.innerWidth
  )
    return false;
  return node.checkVisibility({
    opacityProperty: true,
    visibilityProperty: true,
  });
}

function checkOverlay(doc) {
  const overlays = doc.querySelectorAll(
    "vite-error-overlay, #replit-dev-banner, replit-dev-banner, #webpack-dev-server-client-overlay, #react-error-overlay, #runtime-error-modal",
  );
  if (
    [...overlays].some(visible) ||
    /temporary development preview|publish your app for secure sharing/i.test(
      doc.body.innerText,
    )
  ) {
    throw Error("Development overlay visible");
  }
}

async function checkFrame(frame, index) {
  const [name, route, ...markers] = screens[index];
  try {
    const doc = frame.contentDocument;
    if (
      !doc?.body ||
      doc.documentElement.dataset.screen !== String(index) ||
      doc.location.pathname !== route
    ) {
      throw Error(`Expected screen ${index} at ${route}`);
    }
    checkOverlay(doc);
    for (const selector of markers) {
      const node = doc.querySelector(selector);
      if (
        !visible(node) ||
        (selector === "h1" && node.textContent.trim() !== name)
      ) {
        throw Error(`Expected visible ${selector}`);
      }
    }
    if (index === 1 && doc.querySelector(".jb-top, .jb-garden"))
      throw Error("Bloom must be hidden");
    if (
      index === 2 &&
      Math.abs(
        doc.querySelector(".jb-panel-head").getBoundingClientRect().top,
      ) > 32
    ) {
      throw Error("Garden not scrolled to pillbox");
    }
    if (index !== 0 && index !== 2) return;
    await Promise.all(
      ["pillbox", "garden"].map(async (pose, i) => {
        const image = doc.querySelector(i ? ".jb-garden img" : ".jb-joti img");
        if (
          !image ||
          new URL(image.currentSrc || image.src).pathname !==
            `/images/bloom/${pose}.webp`
        ) {
          throw Error(`Missing Joti ${pose}.webp`);
        }
        try {
          await image.decode();
        } catch {
          throw Error(`Cannot decode Joti ${pose}.webp`);
        }
        if (!image.complete || !image.naturalWidth || !image.naturalHeight)
          throw Error(`Empty Joti ${pose}.webp`);
        if (index === i * 2 && !visible(image))
          throw Error(`Joti ${pose} not visible`);
      }),
    );
  } catch (error) {
    throw Error(`Frame ${index + 1} (${name}): ${error.message}`);
  }
}

export async function checkSheet(doc) {
  checkOverlay(doc);
  const frames = [...doc.querySelectorAll("body > div > iframe")];
  if (frames.length !== screens.length) throw Error("Expected six frames");
  await Promise.all(frames.map(checkFrame));
}

export function monitor(doc) {
  const status = doc.getElementById("status");
  let stableSince;
  let problem = "Frames or images did not finish loading";
  function fail() {
    doc.documentElement.dataset.capture = "failed";
    doc.title = "Capture blocked";
    status.textContent = `Capture blocked: ${problem}`;
    status.hidden = false;
  }
  const deadline = setTimeout(fail, 15000);
  async function poll() {
    try {
      await checkSheet(doc);
      stableSince ??= performance.now();
      if (
        performance.now() - stableSince >= 1000 &&
        doc.documentElement.dataset.capture !== "failed"
      ) {
        clearTimeout(deadline);
        doc.documentElement.dataset.capture = "ready";
        doc.title = "Bloom capture ready";
        status.hidden = true;
      }
    } catch (error) {
      problem = error.message;
      status.textContent = `Checking capture: ${problem}`;
      stableSince = undefined;
      if (status.hidden) fail();
    }
    if (doc.documentElement.dataset.capture !== "failed") setTimeout(poll, 250);
  }
  poll();
}
