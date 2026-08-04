// ============================================================
// HTML Sanitizer (DOMPurify)
// ============================================================
// Sanitizes HTML email content to prevent XSS and injection
// attacks. Runs server-side using jsdom.
// ============================================================

import { JSDOM } from "jsdom";
import createDOMPurify from "dompurify";

// ─── Server-side DOMPurify setup ─────────────────────────────
const jsdomWindow = new JSDOM("").window;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const DOMPurify = createDOMPurify(jsdomWindow as any);

// Allowed tags for email HTML rendering
const ALLOWED_TAGS = [
  "a", "abbr", "acronym", "address", "area", "article", "aside",
  "b", "bdi", "bdo", "blockquote", "br", "button", "caption",
  "center", "cite", "code", "col", "colgroup", "data", "datalist",
  "dd", "del", "details", "dfn", "dialog", "dir", "div", "dl", "dt",
  "em", "fieldset", "figcaption", "figure", "font", "footer", "form",
  "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "i", "img",
  "input", "ins", "kbd", "label", "legend", "li", "main", "map",
  "mark", "menu", "meter", "nav", "ol", "optgroup", "option",
  "output", "p", "pre", "progress", "q", "rb", "rp", "rt", "rtc",
  "ruby", "s", "samp", "section", "select", "small", "span", "strike",
  "strong", "sub", "summary", "sup", "table", "tbody", "td",
  "template", "textarea", "tfoot", "th", "thead", "time", "tr",
  "tt", "u", "ul", "var", "wbr",
];

const ALLOWED_ATTR = [
  "accept", "action", "align", "alt", "autocomplete", "background",
  "bgcolor", "border", "cellpadding", "cellspacing", "checked",
  "cite", "class", "clear", "color", "cols", "colspan", "coords",
  "datetime", "disabled", "dir", "enctype", "for", "headers", "height",
  "hidden", "high", "href", "id", "lang", "list", "loop", "low",
  "max", "maxlength", "media", "method", "min", "multiple", "name",
  "noshade", "nowrap", "open", "optimum", "pattern", "placeholder",
  "poster", "preload", "pubdate", "radiogroup", "readonly", "rel",
  "required", "rev", "reversed", "rows", "rowspan", "spellcheck",
  "scope", "selected", "shape", "size", "span", "src", "start",
  "step", "style", "summary", "tabindex", "target", "title", "type",
  "usemap", "valign", "value", "width", "wrap",
  // SVG
  "xmlns", "viewbox", "d", "fill", "cx", "cy", "r", "rx", "ry",
  "x", "y", "x1", "y1", "x2", "y2", "points", "transform",
  "stroke", "stroke-width", "opacity",
];

const ALLOWED_CSS_PROPERTIES = [
  "background", "background-color", "border", "border-bottom",
  "border-color", "border-left", "border-radius", "border-right",
  "border-style", "border-top", "border-width", "clear", "color",
  "display", "float", "font", "font-family", "font-size",
  "font-style", "font-weight", "height", "line-height", "margin",
  "margin-bottom", "margin-left", "margin-right", "margin-top",
  "max-width", "min-width", "padding", "padding-bottom",
  "padding-left", "padding-right", "padding-top", "text-align",
  "text-decoration", "text-indent", "vertical-align", "width",
  "white-space", "word-break", "word-wrap", "overflow-wrap",
  "overflow", "max-height",
];

// ─── Sanitize HTML for Email Display ─────────────────────────
export function sanitizeEmailHtml(html: string): string {
  if (!html) return "";

  // Pre-processing: remove dangerous protocols
  let cleaned = html
    .replace(/javascript:/gi, "removed:")
    .replace(/vbscript:/gi, "removed:")
    .replace(/data:text\/html/gi, "removed:text/html")
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, ""); // Remove inline event handlers

  const sanitized = DOMPurify.sanitize(cleaned, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: ["target"],
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "textarea", "button", "select"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus", "onblur"],
    WHOLE_DOCUMENT: false,
    RETURN_DOM: false,
    RETURN_DOM_FRAGMENT: false,
    RETURN_TRUSTED_TYPE: false,
  });

  // Wrap all links to open in new tab and add rel=noopener
  return sanitized.replace(
    /<a\s/gi,
    '<a target="_blank" rel="noopener noreferrer nofollow" '
  );
}

// ─── Sanitize Plain Text (escape HTML entities) ─────────────
export function sanitizePlainText(text: string): string {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

// ─── Strip all HTML tags (for plain text fallback) ───────────
export function stripHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
