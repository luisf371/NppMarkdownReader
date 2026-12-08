(() => {
  "use strict";

  const post = (message) => {
    try { window.chrome.webview.postMessage(message); } catch (_) { /* host unavailable */ }
  };

  const content = document.getElementById("reader-content");
  const progress = document.getElementById("reading-progress");
  const toc = document.getElementById("reader-toc");
  const root = document.documentElement;
  const layout = document.querySelector(".reader-layout");
  let scrollQueued = false;

  const scrollRatio = () => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return max === 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / max));
  };

  const reportScroll = () => {
    scrollQueued = false;
    const ratio = scrollRatio();
    // A transform skips layout; changing width re-laid out the page every frame.
    progress.style.transform = `scaleX(${ratio.toFixed(4)})`;
    post(`scroll:${ratio.toFixed(6)}`);
  };

  window.addEventListener("scroll", () => {
    if (!scrollQueued) {
      scrollQueued = true;
      window.requestAnimationFrame(reportScroll);
    }
  }, { passive: true });

  // Same anchors as GitHub (github-slugger), so in-page links written for
  // GitHub work here: accents, underscores and repeated dashes are kept, and
  // repeats are numbered -1, -2, ...
  const slugCounts = new Map();
  const slugFor = (text) => {
    const base = text.toLowerCase()
      .replace(/[^\p{L}\p{M}\p{Nd}\p{Nl}\p{Pc}\p{Alphabetic} -]/gu, "")
      .replace(/ /g, "-") || "section";
    let slug = base;
    while (slugCounts.has(slug)) {
      const count = slugCounts.get(base) + 1;
      slugCounts.set(base, count);
      slug = `${base}-${count}`;
    }
    slugCounts.set(slug, 0);
    return slug;
  };

  // Every level, in document order: GitHub numbers repeated titles across all
  // of them, so skipping h5/h6 would shift the anchors of later headings.
  const headings = [...content.querySelectorAll("h1, h2, h3, h4, h5, h6")];
  for (const heading of headings) {
    if (!heading.id) heading.id = slugFor(heading.textContent || "section");
    const anchor = document.createElement("a");
    anchor.className = "heading-anchor";
    anchor.href = `#${encodeURIComponent(heading.id)}`;
    anchor.setAttribute("aria-label", "Link to this section");
    anchor.textContent = "#";
    heading.prepend(anchor);
  }

  const tocHeadings = headings.filter((heading) => heading.tagName === "H2" || heading.tagName === "H3");
  if (tocHeadings.length >= 3) {
    const title = document.createElement("div");
    title.className = "toc-title";
    title.textContent = "On this page";
    toc.append(title);
    for (const heading of tocHeadings) {
      const link = document.createElement("a");
      link.href = `#${encodeURIComponent(heading.id)}`;
      link.dataset.level = heading.tagName.substring(1);
      link.dataset.target = heading.id;
      link.textContent = heading.textContent.replace(/^#/, "").trim();
      toc.append(link);
    }

    const links = [...toc.querySelectorAll("a")];
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (!visible) return;
      // link.hash is percent-encoded, so it never equals a non-ASCII id.
      for (const link of links) link.classList.toggle("active", link.dataset.target === visible.target.id);
    }, { rootMargin: "-15% 0px -72% 0px", threshold: 0 });
    tocHeadings.forEach((heading) => observer.observe(heading));
  }

  for (const table of content.querySelectorAll("table")) {
    if (table.parentElement?.classList.contains("table-wrap")) continue;
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    table.replaceWith(wrap);
    wrap.append(table);
  }

  const copyText = async (text) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (!copied) throw new Error("Copy command was rejected");
  };

  for (const pre of content.querySelectorAll("pre")) {
    const code = pre.querySelector("code");
    if (!code) continue;
    const languageClass = [...code.classList].find((name) => name.startsWith("language-"));
    if (languageClass) {
      const label = document.createElement("span");
      label.className = "code-language";
      label.textContent = languageClass.substring("language-".length);
      pre.append(label);
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy-code";
    button.textContent = "Copy";
    button.addEventListener("click", async () => {
      try {
        await copyText(code.innerText);
        button.textContent = "Copied";
        window.setTimeout(() => { button.textContent = "Copy"; }, 1200);
      } catch (_) {
        button.textContent = "Copy failed";
        window.setTimeout(() => { button.textContent = "Copy"; }, 1600);
      }
    });
    pre.append(button);
  }

  for (const image of content.querySelectorAll("img")) {
    image.addEventListener("error", () => {
      const replacement = document.createElement("div");
      replacement.className = "image-error";
      replacement.textContent = image.alt ? `Image unavailable: ${image.alt}` : "Image unavailable";
      image.replaceWith(replacement);
    }, { once: true });
  }

  // Measurements start only here, after every DOM change above: reading
  // layout earlier forces an extra full layout of the document.
  //
  // The contents pane is anchored to the content card's right edge, so it can
  // never overlap the card. CSS positions it; this only decides whether the
  // space beside the card actually fits it. Fill mode is the exception: the
  // layout reserves space for the contents (see .reader-layout in reader.css),
  // so the test is whether the remaining column stays at least as wide as the
  // plugin's minimum fixed content width (560px).
  const rootStyle = getComputedStyle(root);
  const cssLength = (name, fallback) => {
    const value = parseFloat(rootStyle.getPropertyValue(name));
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  const tocSpaceNeeded = cssLength("--toc-edge", 18) +
    cssLength("--toc-width", 210) + cssLength("--toc-gap", 36);
  const layoutSidePadding = () =>
    (layout ? parseFloat(getComputedStyle(layout).paddingLeft) : 0) || 28;

  const updateTocLayout = () => {
    const viewport = root.clientWidth;
    const fits = root.dataset.fill === "true"
      ? viewport - layoutSidePadding() - tocSpaceNeeded >= 560
      : viewport - content.getBoundingClientRect().right >= tocSpaceNeeded;
    // data-toc is the user's Show Table of Contents setting; anything other
    // than an explicit "false" leaves it enabled.
    const enabled = root.dataset.toc !== "false";
    const shown = enabled && toc.childElementCount > 0 && fits;
    toc.dataset.shown = shown ? "true" : "false";
    root.dataset.tocShown = shown ? "true" : "false";
  };
  window.addEventListener("resize", updateTocLayout, { passive: true });
  // The host's presentation script dispatches this after changing width,
  // alignment, or fill mode, all of which move the anchor edge.
  window.addEventListener("reader:relayout", updateTocLayout);
  updateTocLayout();

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" || (event.ctrlKey && event.altKey && event.key.toLowerCase() === "m")) {
      event.preventDefault();
      post("exit");
      return;
    }
    if (event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "s") {
      event.preventDefault();
      post(event.shiftKey ? "save-as" : "save");
    }
  });

  const initial = Number.parseFloat(document.body.dataset.scroll || "0");
  const pageRevision = new URLSearchParams(window.location.search).get("revision") || "";
  let restoreAnnounced = false;
  const restoreScroll = () => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    // "instant" bypasses the page-wide smooth scrolling so the offset applies
    // synchronously; "auto" defers to the CSS scroll-behavior and animates from
    // the top, which makes any immediate scrollY read report the wrong ratio.
    window.scrollTo({ top: Math.max(0, Math.min(1, initial)) * max, behavior: "instant" });
    if (!restoreAnnounced) {
      // First restore settled: hand the host the revision token so it can open
      // its scroll-report gate. Reports before this point describe page setup,
      // not reader position, and must not overwrite the saved ratio.
      restoreAnnounced = true;
      post(`scroll-ready:${pageRevision}:${scrollRatio().toFixed(6)}`);
    } else {
      reportScroll();
    }
  };
  // Images can finish loading long after the user started reading; the second
  // restore must not yank them back once they have scrolled or pressed a key.
  let userMoved = false;
  for (const type of ["wheel", "keydown", "pointerdown", "touchstart"]) {
    window.addEventListener(type, () => { userMoved = true; }, { once: true, passive: true });
  }
  window.requestAnimationFrame(restoreScroll);
  window.addEventListener("load", () => window.setTimeout(() => {
    if (!userMoved) restoreScroll();
  }, 0), { once: true });
})();
