import React from "react";
import { useText } from "./language.js";
const h = React.createElement;
const sections = [
  ["stepBasic", "jumpBasic"],
  ["precisionTitle", "jumpPrecision"],
  ["stepScope", "jumpScope"],
  ["stepReview", "jumpReview"],
];

export function goToSection(button, key) {
  const target = button
    .closest("[data-nk-panel]")
    .querySelector('[data-nk-target="' + key + '"]');
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start", inline: "nearest" });
}

export function SectionNav() {
  const t = useText();
  const ref = React.useRef(null);
  const [active, setActive] = React.useState("stepBasic");
  React.useLayoutEffect(() => {
    const nav = ref.current;
    const editor = nav.closest(".nk-editor");
    let scroller = editor.parentElement;
    while (
      scroller &&
      !/^(auto|scroll)$/.test(getComputedStyle(scroller).overflowY)
    )
      scroller = scroller.parentElement;
    const viewport = scroller ?? document.scrollingElement;
    let frame;
    function measure() {
      frame = undefined;
      const sticky = getComputedStyle(nav).position === "sticky";
      const top = scroller?.getBoundingClientRect().top ?? 0;
      const edge = (sticky ? nav.getBoundingClientRect().bottom : top) + 20;
      let current = "stepBasic";
      for (const title of editor.querySelectorAll("[data-nk-target]")) {
        if (title.getBoundingClientRect().top > edge) break;
        current = title.dataset.nkTarget;
      }
      // A short final section cannot scroll all the way to the top.
      if (
        viewport.scrollTop > 0 &&
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= 2
      )
        current = "stepReview";
      setActive(current);
    }
    function schedule() {
      if (frame === undefined) frame = requestAnimationFrame(measure);
    }
    const observer = new ResizeObserver(() => {
      editor.style.setProperty("--nk-nav-height", nav.offsetHeight + "px");
      schedule();
    });
    observer.observe(nav);
    observer.observe(editor);
    observer.observe(viewport);
    (scroller ?? document).addEventListener("scroll", schedule);
    return () => {
      (scroller ?? document).removeEventListener("scroll", schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
      editor.style.removeProperty("--nk-nav-height");
    };
  }, []);
  return h(
    "nav",
    { className: "nk-jump", ref, "aria-label": t("heading") },
    sections.map(([key, label]) =>
      h(
        "button",
        {
          type: "button",
          key,
          "aria-current": active === key ? "location" : undefined,
          onClick: (e) => goToSection(e.currentTarget, key),
        },
        t(label),
      ),
    ),
  );
}
