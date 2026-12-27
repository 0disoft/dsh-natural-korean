import React from "react";
import { dictionaries, languages, languageOf } from "./dictionary.js";
export { localized, optionLabels } from "./dictionary.js";
const h = React.createElement;
const Language = React.createContext("ko");
const panelStyles = `
  [data-nk-panel] .nk-diff {width:100%;table-layout:fixed;text-align:start;font-size:.92em;border-collapse:collapse;margin:20px 0;font-variant-numeric:tabular-nums}
  [data-nk-panel] .nk-diff :is(th,td) {padding:7px 9px;text-align:start;vertical-align:top;overflow-wrap:anywhere}
  [data-nk-panel] .nk-diff th {font-weight:550;color:var(--nk-mid)}
  [data-nk-panel] .nk-diff th:first-child {width:27%}
  [data-nk-panel] .nk-diff thead th {font-weight:650;color:var(--nk-text);background:var(--nk-surface)}
  [data-nk-panel] .nk-diff tr[data-changed] td:last-child {background:var(--nk-tint);color:var(--nk-accent)}
  @container nk (max-width:420px){[data-nk-panel] .nk-diff :is(th,td){padding:6px 4px}}
  [data-nk-panel] :is(.nk-anchor,.nk-picker,.nk-diff) {scroll-margin-block-start:calc(var(--nk-nav-height,0px) + 14px)}
  [data-nk-panel] .nk-create {margin-block:12px 18px;background:var(--nk-surface);padding:10px 14px}
  [data-nk-panel] .nk-create .nk-btn-row {justify-content:end;margin-top:4px}
  [data-nk-panel] .nk-fields {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 16px}
  [data-nk-panel] :is(.nk-fields,.nk-defaults) .nk-choice {margin:0;padding-inline:0;display:grid;grid-template-columns:minmax(0,1fr);align-content:end;font-size:.93em;color:var(--nk-mid)}
  [data-nk-panel] .nk-fields .nk-choice :is(select,input:not([type=checkbox])) {min-width:0;width:100%}
  @container nk (max-width:440px){[data-nk-panel] .nk-fields{grid-template-columns:minmax(0,1fr)}}
  [data-nk-panel] .nk-options {display:flex;gap:4px;flex-wrap:wrap;margin-block:10px}
  [data-nk-panel] .nk-options button {background:transparent;color:var(--nk-mid);font-size:.93em;min-height:38px;white-space:normal}
  [data-nk-panel] .nk-options button[aria-pressed=true] {background:var(--nk-tint);color:var(--nk-accent);font-weight:700;text-decoration:underline;text-underline-offset:4px}
  [data-nk-panel] .nk-picker {display:grid;grid-template-columns:minmax(0, 35%) minmax(0, 1fr);gap:22px;align-items:start;margin-block:18px; font-variant-numeric:tabular-nums}
  [data-nk-panel] .nk-stacked {display:grid;grid-template-columns:minmax(0,1fr);margin:0}
  [data-nk-panel] .nk-stacked button {text-align:start;padding:8px 10px}
  [data-nk-panel] .nk-stacked small {display:block;font-weight:400;margin:1px 0}
  [data-nk-panel] .nk-warning {color:var(--nk-warning);font-weight:650}
  [data-nk-panel] .nk-positive {color:var(--nk-accent);font-size:.93em}
  [data-nk-panel] .nk-reading {font-family:"Noto Serif CJK KR",Batang,serif;line-height:1.75;font-weight:600;color:var(--nk-text);padding:14px;background:var(--nk-surface);margin-block:12px}
  [data-nk-panel] .nk-facts {margin:10px 0;font-size:.92em}
  [data-nk-panel] .nk-facts > div {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:8px;padding-block:6px}
  [data-nk-panel] .nk-facts dt {color:var(--nk-muted)}
  [data-nk-panel] .nk-facts dd {margin:0;text-align:end;font-weight:550}
  [data-nk-panel] .nk-meter {height:6px;background:repeating-linear-gradient(120deg,var(--nk-fill) 0 3px,var(--nk-warning) 3px 4px);margin-block:10px}
  [data-nk-panel] .nk-meter span {display:block;height:100%;background:var(--nk-accent)}
  @container nk (max-width:520px){
    [data-nk-panel] .nk-picker{grid-template-columns:minmax(0,1fr);gap:14px}
    [data-nk-panel] .nk-stacked{grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  [data-nk-panel] {
    color-scheme: light;
    container: nk / inline-size;
    font-size: 15px;
    --nk-accent: light-dark(#006b65, #8ae0d0);
    --nk-tint: color-mix(in srgb, var(--nk-accent) 10%, var(--nk-base));
    --nk-warning: light-dark(#964414, #ffbf86);
    accent-color: var(--nk-accent);
    --nk-text: var(--dsw-alias-label-primary, CanvasText);
    --nk-base: var(--dsw-alias-bg-base, Canvas);
    --nk-mid: color-mix(in srgb, var(--nk-text) 78%, var(--nk-base));
    --nk-muted: color-mix(in srgb, var(--nk-text) 67%, var(--nk-base));
    --nk-fill: color-mix(in srgb, var(--nk-text) 7%, var(--nk-base));
    --nk-surface: color-mix(in srgb, var(--nk-text) 3.5%, var(--nk-base));
    --nk-row-hover: color-mix(in srgb, var(--nk-text) 4%, transparent);
    color: var(--nk-text);
    overflow-wrap: anywhere;
    line-height: 1.6;
    max-width: 720px;
    margin-inline: 0;
  }
  [role="dialog"] [data-nk-panel] {
    --nk-base: var(--dsw-alias-bg-layer-2, Canvas);
  }
  body[data-ds-dark-theme] [data-nk-panel] { color-scheme: dark; }
  [data-nk-panel] :is(input, select, textarea, button) {
    box-sizing: border-box;
    max-width: 100%;
    font: inherit;
    line-height: 1.5;
    color: inherit;
    background: var(--nk-fill);
    border: 0;
    border-radius: 7px;
    box-shadow: none;
    scroll-margin-block: calc(var(--nk-nav-height, 0px) + 14px) 116px;
  }
  [data-nk-panel] :is(input:not([type=checkbox]), select, button, textarea) { padding: 7px 12px; }
  [data-nk-panel] :is(button, select, summary) { cursor: pointer; }
  [data-nk-panel] :is(select, option) { color: CanvasText; background-color: Canvas; }
  [data-nk-panel] select { background-color: light-dark(#f0f3f4, #212225); }
  [data-nk-panel] button { font-weight: 550; }
  [data-nk-panel] button[aria-pressed=true] { background: var(--nk-tint); color: var(--nk-accent); }
  [data-nk-panel] textarea { resize: vertical; }
  [data-nk-panel] textarea::placeholder { color: var(--nk-muted); opacity: 1; }
  [data-nk-panel] button:hover:not(:disabled) { background-color: color-mix(in srgb, var(--nk-text) 13%, var(--nk-base)); }
  [data-nk-panel] :is(select, option, button):disabled { color: GrayText; cursor: default; }
  [data-nk-panel] :focus-visible { outline: 2px solid var(--nk-accent); outline-offset: 2px; }
  [data-nk-panel] :is(h3, h4, h5) { color: var(--nk-text); font-size: 1em; font-weight: 650; margin: 24px 0 8px; line-height: 1.5; }
  [data-nk-panel] h3 { font-size: 1.27em; font-weight: 720; letter-spacing: -0.025em; }
  [data-nk-panel] h4 { margin-top: 44px; margin-bottom: 8px; font-size: 1.05em; font-weight: 700; scroll-margin-top: 16px; }
  [data-nk-panel] h5 { margin-top: 26px; margin-bottom: 6px; font-size: 0.97em; font-weight: 650; scroll-margin-top: 16px; }
  [data-nk-panel] [data-nk-target] { scroll-margin-block-start: calc(var(--nk-nav-height, 0px) + 14px); }
  [data-nk-panel] .nk-start { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; margin: 19px 0 12px; }
  [data-nk-panel] .nk-start :is(h4, label) { margin: 0; }
  [data-nk-panel] .nk-start label { color: var(--nk-mid); font-size: .93em; cursor: pointer; }
  [data-nk-panel] .nk-start input[type=checkbox] { appearance: none; width: 32px; height: 18px; padding: 0; border-radius: 12px; background: var(--nk-muted); display: grid; align-items: center; cursor: pointer; }
  [data-nk-panel] .nk-start input:checked { background: var(--nk-accent); }
  [data-nk-panel] .nk-start input::before { content:""; width: 12px; height: 12px; border-radius: 50%; background: var(--nk-base); margin-inline: 3px; }
  [data-nk-panel] .nk-start input:checked::before { justify-self: end; }
  @media (forced-colors: active) {
    [data-nk-panel] .nk-start input[type=checkbox] { appearance: auto; }
    [data-nk-panel] .nk-start input::before { content:none; }
  }
  [data-nk-panel] :is(p, pre, small) { max-inline-size: 68ch; line-height: 1.65; margin: 4px 0; text-wrap: pretty; }
  [data-nk-panel] :is(p, pre) { color: var(--nk-mid); }
  [data-nk-panel] small { color: var(--nk-muted); font-size: 0.9em; line-height: 1.58; }
  [data-nk-panel] [role=alert], [data-nk-panel] [role=status] { color: var(--nk-text); font-weight: 550; }
  [data-nk-panel] .nk-alert { font-family: inherit; padding-block: 8px; margin-top: 12px; color: var(--nk-warning); white-space: pre-wrap; }
  [data-nk-panel] fieldset { min-width: 0; padding: 0; margin: 12px 0; border: 0; }
  [data-nk-panel] legend { padding: 0; }
  [data-nk-panel] input[type=checkbox] { margin: 0; vertical-align: middle; flex-shrink: 0; }
  [data-nk-panel] .nk-check { display: flex; align-items: center; gap: 8px; margin-block: 10px; line-height: 1.55; }
  [data-nk-panel] .nk-choice { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px 14px; padding-block: 4px; margin-block: 2px; border-radius: 7px; }
  [data-nk-panel] .nk-choice :is(select, input:not([type=checkbox])) { flex: 0 1 290px; width: min(50%, 290px); min-width: 168px; }
  [data-nk-panel] .nk-choice input::placeholder { color: var(--nk-muted); opacity: 1; }
  [data-nk-panel] .nk-choice + small { display: block; margin: 2px 0 10px; }
  [data-nk-panel] .nk-btn-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
  [data-nk-panel] .nk-btn-compact { padding: 3px 9px; font-size: 0.86em; line-height: 1.4; white-space: nowrap; flex-shrink: 0; }
  [data-nk-panel] .nk-btn-primary { background: var(--nk-accent); color: var(--nk-base); font-weight: 600; }
  [data-nk-panel] .nk-btn-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--nk-text) 88%, var(--nk-base)); }
  [data-nk-panel] .nk-btn-primary:disabled { background: var(--nk-fill); color: var(--nk-muted); opacity: 0.9; }
  [data-nk-panel] .nk-defaults { display: grid; grid-template-columns: minmax(0, 1.35fr) repeat(2, minmax(0, 1fr)); gap: 12px; }
  [data-nk-panel] .nk-defaults .nk-choice {padding-block:0}
  [data-nk-panel] .nk-defaults .nk-choice select { min-width: 0; width: 100%; font-size: 1.07em; }
  [data-nk-panel] .nk-preset-help { display: block; margin-top: 7px; }
  [data-nk-panel] .nk-sample { background: var(--nk-surface); margin: 12px 0 18px; padding: 12px 16px; }
  [data-nk-panel] .nk-reader {margin:12px 0 0;justify-content:space-between}
  [data-nk-panel] .nk-reader button {background:transparent;color:var(--nk-accent);padding:6px 0;font-size:.91em}
  [data-nk-panel] .nk-sample-head { display: flex; align-items: center; justify-content: space-between; gap: 4px 10px; flex-wrap: wrap; }
  [data-nk-panel] .nk-sample-head > small { color: var(--nk-accent); font-weight: 600; }
  [data-nk-panel] .nk-sample-head .nk-choice { max-width: 100%; margin: 0; padding: 0; gap: 8px; font-size: .9em; color: var(--nk-muted); }
  [data-nk-panel] .nk-sample-head .nk-choice select { min-width: 0; flex: 0 1 auto; width: auto; padding-block: 4px; }
  [data-nk-panel] .nk-sample .nk-sample-q { margin-top: 9px; color: var(--nk-muted); font-size: .94em; }
  [data-nk-panel] .nk-sample .nk-sample-a { margin-top: 5px; margin-bottom: 0; font: 600 1.1em/1.72 "Noto Serif CJK KR", Batang, serif; color: var(--nk-text); }
  [data-nk-panel] .nk-entry { margin: 24px 0; }
  [data-nk-panel] .nk-entry > legend { font-weight: 600; color: var(--nk-text); margin-bottom: 6px; }
  [data-nk-panel] .nk-entry-footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; }
  [data-nk-panel] .nk-entry-footer .nk-check { margin-block: 0; }
  [data-nk-panel] .nk-code-preview { font-family: inherit; font-size: 0.93em; color: var(--nk-text); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; margin-block: 10px 16px; }
  [data-nk-panel] .nk-compare-cases { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; }
  [data-nk-panel] .nk-compare-case { margin-block: 6px; padding: 0; }
  [data-nk-panel] .nk-compare-case strong { display: block; color: var(--nk-text); font-weight: 650; margin-bottom: 4px; }
  [data-nk-panel] .nk-compare-case p { margin: 0; color: var(--nk-mid); }
  [data-nk-panel] .nk-precision-lead { margin-bottom: 14px; }
  [data-nk-panel] .nk-precision-item { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 10px; align-items: start; margin-block: 14px; }
  [data-nk-panel] .nk-precision-item > input[type=checkbox] { margin-top: 4px; }
  [data-nk-panel] .nk-precision-body { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
  [data-nk-panel] .nk-precision-title { font-weight: 600; color: var(--nk-text); line-height: 1.5; }
  [data-nk-panel] .nk-precision-body .nk-choice { margin-block: 4px 2px; }
  [data-nk-panel] .nk-precision-body small { margin: 0; }
  [data-nk-panel] .nk-precision-body [role=status] { margin-top: 2px; color: var(--nk-text); font-weight: 550; }
  [data-nk-panel] .nk-fit { margin-top: 12px; }
  [data-nk-panel] .nk-heading, [data-nk-panel] .nk-actions, [data-nk-panel] .nk-buttons, [data-nk-panel] .nk-jump { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  [data-nk-panel] .nk-heading { justify-content: space-between; margin: 6px 0 10px; }
  [data-nk-panel] .nk-heading label { color: var(--nk-muted); font-size: .91em; }
  [data-nk-panel] .nk-heading select { padding-block: 4px; }
  [data-nk-panel] .nk-error-link { background: transparent; padding-inline: 0; color: var(--nk-warning); }
  [data-nk-panel] .nk-buttons [role=status] { flex-basis: 100%; text-align: end; font-size: .92em; }
  [data-nk-panel] .nk-state { font-size: .96em; }
  [data-nk-panel] .nk-session { display: block; margin: 3px 0 12px; max-inline-size: 75ch; text-wrap: balance; }
  [data-nk-panel] .nk-jump { column-gap: 22px; row-gap: 0; padding-block: 4px; background: var(--nk-base); }
  [data-nk-panel] .nk-jump button { border-radius: 0; padding: 7px 0; background: transparent; color: var(--nk-muted); font-size: .94em; }
  [data-nk-panel] .nk-jump button:is(:hover, [aria-current]) { background: transparent; color: var(--nk-accent); }
  [data-nk-panel] .nk-jump button[aria-current] { font-weight: 680; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 8px; }
  [data-nk-panel] .nk-actions { justify-content: space-between; padding-block: 12px; margin-top: 24px; background: var(--nk-base); }
  [data-nk-panel] .nk-buttons { justify-content: flex-end; gap: 4px; }
  [data-nk-panel] .nk-buttons button:not(.nk-btn-primary) { background: transparent; color: var(--nk-mid); }
  [data-nk-panel] .nk-buttons button:not(.nk-btn-primary):hover { background: var(--nk-fill); }
  [data-nk-panel] .nk-usage { flex: 1 1 160px; font-size: 0.92em; font-variant-numeric: tabular-nums; display: flex; align-items: center; flex-wrap: wrap; gap: 3px 8px; }
  [data-nk-panel] .nk-usage button { background: transparent; text-decoration: underline; text-underline-offset: 3px; padding: 0; color: var(--nk-text); font-weight: 600; }
  [data-nk-panel] .nk-usage button:hover { background: transparent; opacity: 0.82; }
  [data-nk-panel] .nk-row-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 4px 6px; }
  [data-nk-panel] .nk-row-name { color: var(--nk-text); font-weight: 600; }
  [data-nk-panel] .nk-row-example { display: block; margin-top: 5px; font-weight: 400; color: var(--nk-muted); line-height: 1.5; }
  [data-nk-panel] .nk-row-status { display: block; margin-top: 2px; font-size: 0.88em; color: var(--nk-muted); font-weight: 400; }
  [data-nk-panel] .nk-row-status-on { color: var(--nk-text); }
  [data-nk-panel] .nk-row-extra { display: block; margin-top: 2px; font-size: 0.88em; color: var(--nk-muted); }
  [data-nk-panel] .nk-num { text-align: end; white-space: nowrap; font-variant-numeric: tabular-nums; }
  [data-nk-panel]:lang(ko), [data-nk-panel] :lang(ko) { word-break: keep-all; }
  [data-nk-panel] .nk-table-wrap { scroll-margin-block: 68px 105px; overflow-x: auto; margin-top: 10px; }
  [data-nk-panel] .nk-budget-table { width: 100%; min-width: 34em; border-collapse: collapse; table-layout: fixed; font-size: 0.89em; }
  [data-nk-panel] .nk-budget-table thead { background: var(--nk-surface); }
  [data-nk-panel] .nk-budget-table thead th { color: var(--nk-muted); font-weight: 600; font-size: 0.92em; line-height: 1.45; text-wrap: balance; padding: 8px; text-align: start; vertical-align: bottom; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(1) { width: 46%; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(2) { width: 18%; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(3) { width: 17%; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(4) { width: 8%; text-align: end; }
  [data-nk-panel] .nk-budget-table thead th:nth-child(5) { width: 11%; text-align: end; }
  [data-nk-panel] .nk-budget-table tbody :is(th, td) { padding: 8px 6px; vertical-align: top; line-height: 1.52; font-variant-numeric: tabular-nums; color: var(--nk-mid); }
  [data-nk-panel] .nk-budget-table tbody tr:nth-child(even) { background: color-mix(in srgb, var(--nk-text) 2%, transparent); }
  [data-nk-panel] .nk-budget-table tbody tr[aria-current] { background: var(--nk-fill); }
  [data-nk-panel] .nk-budget-table tbody tr[aria-current] td { color: var(--nk-text); }
  [data-nk-panel] .nk-budget-table .nk-usage-num { white-space: nowrap; font-weight: 550; color: var(--nk-text); }
  [data-nk-panel] .nk-decisions { width: 100%; border-collapse: collapse; margin: 10px 0 18px; font-size: 0.92em; }
  [data-nk-panel] .nk-decisions td { padding: 4px 8px; line-height: 1.5; vertical-align: top; color: var(--nk-muted); }
  [data-nk-panel] .nk-decisions tr td:first-child { padding-inline-start: 0; width: 46%; }
  [data-nk-panel] .nk-decisions tr td:last-child { padding-inline-end: 0; width: 14%; text-align: end; font-variant-numeric: tabular-nums; }
  [data-nk-panel] .nk-decisions tr[data-nk-state="selected"] td { color: var(--nk-mid); }
  [data-nk-panel] .nk-decisions tr[data-nk-state="selected"] td:first-child { color: var(--nk-text); font-weight: 550; }
  [data-nk-panel] .nk-decisions tr[data-nk-state="budget"] td { color: var(--nk-text); font-weight: 600; }
  [data-nk-panel] .nk-preview-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; margin: 14px 0 6px; }
  [data-nk-panel] .nk-preview-head strong { font-variant-numeric: tabular-nums; color: var(--nk-text); }
  [data-nk-panel] .nk-preview-head span { color: var(--nk-muted); font-size: 0.92em; }
  [data-nk-panel] .nk-snapshots { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%,220px), 1fr)); gap: 12px; margin-block: 12px; }
  [data-nk-panel] .nk-snapshot { min-width: 0; padding-block: 6px; overflow-wrap: anywhere; }
  [data-nk-panel] .nk-snapshot-after strong { color: var(--nk-accent); }
  [data-nk-panel] .nk-list { padding-inline-start: 18px; margin: 8px 0 14px; line-height: 1.6; }
  [data-nk-panel] .nk-list li { margin-block: 4px; color: var(--nk-mid); }
  [data-nk-panel] .nk-empty-hint { color: var(--nk-muted); font-size: 0.92em; margin: 6px 0; }
  [data-nk-panel] .nk-inline-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-block: 6px; }
  [data-nk-panel] .nk-pager { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-block: 8px; font-size: 0.9em; color: var(--nk-muted); font-variant-numeric: tabular-nums; }
  [data-nk-panel] details { margin: 14px 0; }
  [data-nk-panel] summary { list-style: none; display: flex; align-items: center; gap: 12px; justify-content: space-between; color: var(--nk-mid); font-weight: 550; padding-block: 7px; scroll-margin-block: 90px 112px; }
  [data-nk-panel] summary::-webkit-details-marker { display: none; }
  [data-nk-panel] summary::after { content: ""; flex: 0 0 14px; height: 14px; background: currentColor; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath stroke='black' stroke-width='1.7' stroke-linecap='round' d='M2 8h12M8 2v12'/%3E%3C/svg%3E") center/contain no-repeat; }
  [data-nk-panel] details[open] > summary::after { height: 2px; mask: none; }
  [data-nk-panel] :is(summary:hover, details[open] > summary) { color: var(--nk-accent); }
  [data-nk-panel] .nk-scope-row { margin-block: 6px; padding: 4px 0; }
  @media (hover: hover) and (min-width: 520px) {
    [data-nk-panel] .nk-choice:hover { background: var(--nk-row-hover); }
    [data-nk-panel] :is(.nk-precision-body, .nk-sample, .nk-entry) .nk-choice:hover { background: transparent; }
    [data-nk-panel] .nk-decisions tbody tr:hover { background: var(--nk-row-hover); }
  }
  @container nk (max-width: 510px) {
    [data-nk-panel] .nk-budget-table { min-width: 0; display: block; font-size: .94em; }
    [data-nk-panel] .nk-budget-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    [data-nk-panel] .nk-budget-table tbody { display: block; }
    [data-nk-panel] .nk-budget-table tbody tr { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 12px; padding-block: 14px; }
    [data-nk-panel] .nk-budget-table tbody :is(th,td) { padding: 4px 8px; text-align: start; white-space: normal; }
    [data-nk-panel] .nk-budget-table tbody th { grid-column: 1 / -1; }
    [data-nk-panel] .nk-budget-table td::before { content: attr(data-label); display: block; font-size: .88em; color: var(--nk-muted); }
    [data-nk-panel] .nk-row-extra { display: inline; margin-inline-start: 6px; }
  }
  @container nk (max-width: 480px) {
    [data-nk-panel] .nk-defaults { grid-template-columns: repeat(2,minmax(0,1fr)); }
    [data-nk-panel] .nk-defaults label:first-child { grid-column: 1/-1; }
    [data-nk-panel] .nk-jump { column-gap: 14px; }
    [data-nk-panel] .nk-usage { flex-basis: 100%; }
    [data-nk-panel] .nk-buttons { margin-inline-start: auto; }
    [data-nk-panel] .nk-sample { margin-inline: 0; padding-inline: 8px; }
  }
  @container nk (max-width: 340px) {
    [data-nk-panel] .nk-defaults { grid-template-columns: minmax(0,1fr); }
    [data-nk-panel] .nk-choice :is(select,input:not([type=checkbox])) { min-width: 0; width: 100%; flex-basis: 100%; }
  }
  @media (max-height: 479px) {
    [data-nk-panel] [data-nk-target] { scroll-margin-block-start: 14px; }
  }
  @media (min-height: 480px) {
    [data-nk-panel] .nk-jump { position: sticky; top: 0; z-index: 2; }
  }
  @media (min-height: 600px) {
    [data-nk-panel] .nk-actions { position: sticky; bottom: 0; z-index: 1; }
    [data-nk-panel] .nk-actions::after { content: ""; position: absolute; inset: 100% 0 auto; height: 24px; background: var(--nk-base); pointer-events: none; }
  }
`;
const key = "dsh-natural-korean.ui-language";
function initial() {
  try {
    const saved = localStorage.getItem(key);
    if (Object.hasOwn(dictionaries, saved)) return saved;
  } catch {}
  return languageOf(document.documentElement.lang || navigator.language);
}
export function useText() {
  const locale = React.useContext(Language);
  return (id) => dictionaries[locale][id] ?? dictionaries.ko[id];
}
export function LanguagePicker({ children }) {
  const [language, set] = React.useState(initial);
  return h(
    Language.Provider,
    { value: language },
    h(
      "div",
      { "data-nk-panel": "", lang: language === "zh" ? "zh-Hans" : language },
      h("style", null, panelStyles),
      h(
        "div",
        { className: "nk-heading" },
        h("h3", { style: { margin: 0 } }, dictionaries[language].heading),
        h(
          "label",
          {
            style: {
              display: "flex",
              justifyContent: "flex-end",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 10,
              maxWidth: "100%",
            },
          },
          dictionaries[language].language,
          h(
            "select",
            {
              "data-nk-language": "",
              value: language,
              onChange: (e) => {
                const next = e.target.value;
                set(next);
                try {
                  localStorage.setItem(key, next);
                } catch {}
              },
            },
            ...Object.entries(languages).map(([code, name]) =>
              h("option", { key: code, value: code }, name),
            ),
          ),
        ),
      ),
      children,
    ),
  );
}
