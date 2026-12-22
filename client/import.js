import React from "react";
import {
  archiveChecksumInput,
  archivePayload,
  badArchive,
  prepareSettings,
} from "../dist/v1/import-settings.js";
import { diagnosticsOf } from "../dist/v1/diagnostics.js";
import { useText } from "./language.js";
import { describe } from "./diagnostics.js";
import { Review } from "./review.js";
const h = React.createElement;

async function verify(text) {
  const payload = archivePayload(JSON.parse(text));
  const bytes = new TextEncoder().encode(
    JSON.stringify(archiveChecksumInput(payload)),
  );
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const checksum = Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (payload.checksum !== checksum) throw badArchive();
  return payload;
}

export function ImportSettings({ original, previous, bundleFor, load }) {
  const t = useText();
  const [text, setText] = React.useState("");
  const [result, show] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const preview = result?.original === original ? result : null;
  async function review(local) {
    show(null);
    setBusy(true);
    try {
      const payload = local ? JSON.parse(previous) : await verify(text);
      show({
        original,
        ...prepareSettings(payload, original, bundleFor, [
          __BUNDLE_ID__,
          __NUANCE_ID__,
        ]),
      });
    } catch (error) {
      show({ original, errors: diagnosticsOf(error) });
    } finally {
      setBusy(false);
    }
  }
  const report = preview?.report;
  return h(
    "details",
    null,
    h("summary", null, t("importTitle")),
    h("p", null, t("importHint")),
    h("textarea", {
      "aria-label": t("backupInput"),
      style: { width: "100%" },
      rows: 4,
      value: text,
      disabled: busy,
      onChange: (e) => {
        setText(e.target.value);
        show(null);
      },
    }),
    h(
      "div",
      { className: "nk-btn-row" },
      h(
        "button",
        {
          type: "button",
          disabled: busy || !text.trim(),
          onClick: () => review(false),
        },
        t("previewImport"),
      ),
      previous &&
        h(
          "button",
          { type: "button", disabled: busy, onClick: () => review(true) },
          t("importPrevious"),
        ),
      busy && h("span", { role: "status" }, t("checking")),
    ),
    preview?.errors && h("p", { role: "alert", className: "nk-alert" }, describe(t, preview.errors)),
    report &&
      h(
        React.Fragment,
        null,
        report.bundleChanged && h("p", { role: "status" }, t("bundleChanged")),
        h(
          "p",
          null,
          t("excludedSettings") +
            " · " +
            ([...report.excluded, ...report.unmapped].join(", ") || t("none")),
        ),
        h(
          "p",
          null,
          t("removedScopes") + " · " + (report.removed.join(", ") || t("none")),
        ),
        h(Review, { before: original, after: preview.document }),
        h(
          "div",
          { className: "nk-btn-row" },
          h(
            "button",
            {
              type: "button",
              onClick: () => {
                load(preview.draft);
                show(null);
                setText("");
              },
            },
            t("importDraft"),
          ),
        ),
      ),
  );
}
