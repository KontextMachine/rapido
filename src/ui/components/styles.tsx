/**
 * The shared style sheet of the Rapido components.
 *
 * Each component renders `<ComponentStyles />`. React 19 hoists the `<style>`
 * element into the document head and keeps one copy for each `href`. The rules
 * read the theme tokens through `vars`, so they follow the current theme.
 */

import type { ReactNode } from "react";

import { vars } from "../theme/index.js";

const { color, space, radius, font, shadow } = vars;

const focusRing = `outline: 2px solid ${color.focus}; outline-offset: 2px;`;

/** The CSS text of the components. Exported for the tests. */
export const componentCss = `
.rapido-button {
  display: inline-flex; align-items: center; justify-content: center; gap: ${space.sm};
  border: 1px solid transparent; border-radius: ${radius.md};
  font-family: inherit; font-weight: ${font.weight.medium}; line-height: ${font.lineHeight.tight};
  cursor: pointer; transition: background-color 120ms, border-color 120ms;
}
.rapido-button[data-size="sm"] { padding: ${space.xs} ${space.sm}; font-size: ${font.size.sm}; }
.rapido-button[data-size="md"] { padding: ${space.sm} ${space.lg}; font-size: ${font.size.md}; }
.rapido-button[data-size="lg"] { padding: ${space.md} ${space.xl}; font-size: ${font.size.lg}; }
.rapido-button[data-variant="primary"] { background: ${color.primary}; color: ${color.primaryText}; }
.rapido-button[data-variant="primary"]:hover:not(:disabled) { background: ${color.primaryHover}; }
.rapido-button[data-variant="secondary"] {
  background: ${color.surface}; color: ${color.text}; border-color: ${color.border};
}
.rapido-button[data-variant="secondary"]:hover:not(:disabled) { background: ${color.surfaceMuted}; }
.rapido-button[data-variant="ghost"] { background: transparent; color: ${color.text}; }
.rapido-button[data-variant="ghost"]:hover:not(:disabled) { background: ${color.surfaceMuted}; }
.rapido-button[data-variant="danger"] { background: ${color.danger}; color: ${color.dangerText}; }
.rapido-button[data-variant="danger"]:hover:not(:disabled) { filter: brightness(1.1); }
.rapido-button:focus-visible { ${focusRing} }
.rapido-button:disabled { opacity: 0.5; cursor: not-allowed; }

.rapido-input {
  box-sizing: border-box; width: 100%; padding: ${space.sm} ${space.md};
  border: 1px solid ${color.border}; border-radius: ${radius.md};
  background: ${color.surface}; color: ${color.text};
  font-family: inherit; font-size: ${font.size.md}; line-height: ${font.lineHeight.normal};
}
.rapido-input::placeholder { color: ${color.textMuted}; }
.rapido-input:focus-visible { ${focusRing} border-color: ${color.primary}; }
.rapido-input[aria-invalid="true"] { border-color: ${color.danger}; }
.rapido-input:disabled { opacity: 0.5; cursor: not-allowed; }
textarea.rapido-input { resize: vertical; min-height: 5rem; }

.rapido-check {
  display: inline-flex; align-items: center; gap: ${space.sm};
  color: ${color.text}; font-size: ${font.size.md}; cursor: pointer;
}
.rapido-check input { width: 1rem; height: 1rem; margin: 0; accent-color: ${color.primary}; }
.rapido-check input:focus-visible { ${focusRing} }
.rapido-check:has(input:disabled) { opacity: 0.5; cursor: not-allowed; }
.rapido-switch-track {
  position: relative; display: inline-block; flex: none; width: 2.25rem; height: 1.25rem;
  border-radius: ${radius.full}; background: ${color.border}; transition: background-color 120ms;
}
.rapido-switch-track::after {
  content: ""; position: absolute; top: 2px; left: 2px; width: calc(1.25rem - 4px);
  height: calc(1.25rem - 4px); border-radius: ${radius.full}; background: ${color.surface};
  box-shadow: ${shadow.sm}; transition: transform 120ms;
}
.rapido-switch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.rapido-switch input:checked + .rapido-switch-track { background: ${color.primary}; }
.rapido-switch input:checked + .rapido-switch-track::after { transform: translateX(1rem); }
.rapido-switch input:focus-visible + .rapido-switch-track { ${focusRing} }

.rapido-card {
  background: ${color.surface}; color: ${color.text}; border: 1px solid ${color.border};
  border-radius: ${radius.lg}; box-shadow: ${shadow.sm}; padding: ${space.xl};
}
.rapido-card-title { margin: 0 0 ${space.md}; font-size: ${font.size.lg}; font-weight: ${font.weight.bold}; }

.rapido-table-wrap {
  overflow-x: auto; border: 1px solid ${color.border}; border-radius: ${radius.lg};
  background: ${color.surface};
}
.rapido-table { width: 100%; border-collapse: collapse; font-size: ${font.size.sm}; color: ${color.text}; }
.rapido-table th {
  text-align: left; padding: ${space.sm} ${space.md}; background: ${color.surfaceMuted};
  color: ${color.textMuted}; font-weight: ${font.weight.medium};
}
.rapido-table td { padding: ${space.sm} ${space.md}; border-top: 1px solid ${color.border}; }
.rapido-table caption { padding: ${space.sm}; color: ${color.textMuted}; text-align: left; }

.rapido-badge {
  display: inline-flex; align-items: center; padding: 0 ${space.sm};
  border-radius: ${radius.full}; border: 1px solid currentColor;
  font-size: ${font.size.xs}; font-weight: ${font.weight.medium}; line-height: 1.5rem;
}
.rapido-badge[data-tone="neutral"] { color: ${color.textMuted}; }
.rapido-badge[data-tone="primary"] { color: ${color.primary}; }
.rapido-badge[data-tone="success"] { color: ${color.success}; }
.rapido-badge[data-tone="warning"] { color: ${color.warning}; }
.rapido-badge[data-tone="danger"] { color: ${color.danger}; }

.rapido-avatar {
  display: inline-flex; align-items: center; justify-content: center; flex: none;
  overflow: hidden; border-radius: ${radius.full}; background: ${color.surfaceMuted};
  color: ${color.textMuted}; font-weight: ${font.weight.medium};
}
.rapido-avatar img { width: 100%; height: 100%; object-fit: cover; }

.rapido-overlay {
  position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center;
  justify-content: center; padding: ${space.lg}; background: ${color.overlay};
}
.rapido-modal {
  box-sizing: border-box; width: 100%; max-width: 32rem; max-height: 100%; overflow: auto;
  background: ${color.surface}; color: ${color.text}; border-radius: ${radius.lg};
  box-shadow: ${shadow.lg}; padding: ${space.xl};
}
.rapido-modal:focus-visible { ${focusRing} }
.rapido-modal-title { margin: 0 0 ${space.lg}; font-size: ${font.size.xl}; font-weight: ${font.weight.bold}; }
.rapido-modal-footer { display: flex; justify-content: flex-end; gap: ${space.sm}; margin-top: ${space.xl}; }

.rapido-toasts {
  position: fixed; right: ${space.lg}; bottom: ${space.lg}; z-index: 1100;
  display: flex; flex-direction: column; gap: ${space.sm}; max-width: 24rem;
  background: transparent;
}
.rapido-toast {
  display: flex; align-items: flex-start; gap: ${space.md}; padding: ${space.md} ${space.lg};
  background: ${color.surface}; color: ${color.text}; border: 1px solid ${color.border};
  border-left: 4px solid ${color.primary}; border-radius: ${radius.md}; box-shadow: ${shadow.md};
}
.rapido-toast[data-tone="success"] { border-left-color: ${color.success}; }
.rapido-toast[data-tone="warning"] { border-left-color: ${color.warning}; }
.rapido-toast[data-tone="danger"] { border-left-color: ${color.danger}; }
.rapido-toast-body { flex: 1; }
.rapido-toast-title { font-weight: ${font.weight.bold}; }
.rapido-toast-close {
  border: 0; background: transparent; color: ${color.textMuted}; cursor: pointer;
  font-size: ${font.size.lg}; line-height: 1;
}
.rapido-toast-close:focus-visible { ${focusRing} }

.rapido-tooltip-anchor { position: relative; display: inline-flex; }
.rapido-tooltip {
  position: absolute; left: 50%; bottom: calc(100% + ${space.xs}); transform: translateX(-50%);
  z-index: 1200; padding: ${space.xs} ${space.sm}; border-radius: ${radius.sm};
  background: ${color.text}; color: ${color.background}; font-size: ${font.size.xs};
  white-space: nowrap; pointer-events: none; box-shadow: ${shadow.sm};
}
.rapido-tooltip[data-placement="bottom"] { bottom: auto; top: calc(100% + ${space.xs}); }

.rapido-form { display: flex; flex-direction: column; gap: ${space.lg}; }
.rapido-field { display: flex; flex-direction: column; gap: ${space.xs}; }
.rapido-field-label { font-size: ${font.size.sm}; font-weight: ${font.weight.medium}; color: ${color.text}; }
.rapido-field-required { color: ${color.danger}; margin-left: ${space.xs}; }
.rapido-field-hint { font-size: ${font.size.sm}; color: ${color.textMuted}; }
.rapido-field-error { font-size: ${font.size.sm}; color: ${color.danger}; }

.rapido-shell {
  display: grid; grid-template-columns: 15rem 1fr; grid-template-rows: auto 1fr;
  min-height: 100vh; background: ${color.background}; color: ${color.text};
}
.rapido-shell[data-nav="false"] { grid-template-columns: 1fr; }
.rapido-shell-header {
  grid-column: 1 / -1; display: flex; align-items: center; gap: ${space.lg};
  padding: ${space.md} ${space.xl}; background: ${color.surface};
  border-bottom: 1px solid ${color.border};
}
.rapido-shell-title { margin: 0; font-size: ${font.size.lg}; font-weight: ${font.weight.bold}; }
.rapido-shell-actions { margin-left: auto; display: flex; align-items: center; gap: ${space.sm}; }
.rapido-shell-nav {
  padding: ${space.lg} ${space.md}; background: ${color.surface};
  border-right: 1px solid ${color.border};
}
.rapido-shell-content { min-width: 0; padding: ${space.xl}; }
.rapido-nav-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: ${space.xs}; }
.rapido-nav-link {
  display: block; padding: ${space.sm} ${space.md}; border-radius: ${radius.md};
  color: ${color.text}; text-decoration: none; font-size: ${font.size.sm};
}
.rapido-nav-link:hover { background: ${color.surfaceMuted}; }
.rapido-nav-link:focus-visible { ${focusRing} }
.rapido-nav-link[aria-current="page"] {
  background: ${color.surfaceMuted}; color: ${color.primary}; font-weight: ${font.weight.medium};
}
`;

/**
 * Adds the component style sheet to the document.
 *
 * React keeps one copy of the sheet, so each component can render this element.
 */
export function ComponentStyles(): ReactNode {
  return (
    <style href="rapido-components" precedence="default">
      {componentCss}
    </style>
  );
}

/** Joins the class names that are not empty. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}
