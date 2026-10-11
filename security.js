// ==========================================================================
// TOHFEY — Shared security helpers (XSS protection)
// --------------------------------------------------------------------------
// RULE: any value that did not come from a string literal in our own source
// code (product names, categories, order fields, URLs, colours...) MUST go
// through one of these helpers before it is placed inside an HTML template.
// ==========================================================================

const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;'
};

/**
 * Escape text so it is safe inside HTML text nodes AND quoted attributes.
 * null / undefined become an empty string. Numbers are stringified.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"'`]/g, (ch) => HTML_ESCAPES[ch]);
}

// Alias for readability when the value is used inside an attribute.
export const escapeAttr = escapeHtml;

const SAFE_DATA_URL = /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=\s]+$/i;

/**
 * Return the URL only if it uses a safe scheme, otherwise the fallback.
 * Allowed: http(s), protocol-relative, site-relative paths, blob: and
 * base64 image data URLs. Blocks javascript:, vbscript:, data:text/html...
 */
export function safeUrl(url, fallback = '') {
  if (typeof url !== 'string') return fallback;
  const value = url.trim();
  if (!value) return fallback;

  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('//')) return value;
  if (value.startsWith('/') || value.startsWith('./') || value.startsWith('../')) return value;
  if (/^blob:/i.test(value)) return value;
  if (SAFE_DATA_URL.test(value)) return value;

  return fallback;
}

/** safeUrl() + escapeHtml(), ready to drop into src="..." / href="...". */
export function safeUrlAttr(url, fallback = '') {
  return escapeHtml(safeUrl(url, fallback));
}

/** Only allow plain hex colours (#abc, #aabbcc, #aabbccdd) inside style="". */
export function safeColor(color, fallback = '#888888') {
  return typeof color === 'string' && /^#[0-9a-f]{3,8}$/i.test(color.trim())
    ? color.trim()
    : fallback;
}

/** Make a value safe to use as a CSS class suffix (letters, digits, - and _). */
export function safeClassToken(value, fallback = '') {
  const token = String(value ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
  return token || fallback;
}
