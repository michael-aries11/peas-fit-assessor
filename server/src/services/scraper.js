import { parse } from 'node-html-parser';
import { truncateText } from './extractText.js';

const USER_AGENT =
  'Mozilla/5.0 (compatible; PEASFitAssessor/1.0; +https://peas.org.uk) AppleWebKit/537.36 Chrome/124.0 Safari/537.36';

const REMOVE_TAGS = ['script', 'style', 'noscript', 'nav', 'header', 'footer', 'aside', 'iframe', 'svg'];
const REMOVE_ATTRS = ['cookie', 'announcement', 'skip-link', 'sr-only'];

/**
 * Fetch a public URL and extract meaningful text content.
 * Returns { text, charCount }.
 * Throws a descriptive error if the site is unreachable or blocks scraping.
 */
export async function scrapeUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw Object.assign(new Error('Invalid URL — must be a full http/https address.'), {
      status: 400,
    });
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw Object.assign(new Error('Only http and https URLs are supported.'), { status: 400 });
  }

  let html;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20_000);

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-GB,en;q=0.9',
      },
      redirect: 'follow',
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      throw Object.assign(
        new Error(
          `The funder's site returned an error (HTTP ${res.status}). ` +
            `Try copying the text manually and using the Paste text option.`
        ),
        { status: 502 }
      );
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('html')) {
      throw Object.assign(
        new Error(
          `URL did not return an HTML page (content-type: ${contentType}). ` +
            `Try a page URL rather than a direct file link.`
        ),
        { status: 400 }
      );
    }

    html = await res.text();
  } catch (err) {
    if (err.status) throw err;
    const isAbort = err.name === 'AbortError';
    throw Object.assign(
      new Error(
        isAbort
          ? "The funder's site took too long to respond (20 s timeout). Try Paste text instead."
          : `Could not reach the URL: ${err.message}`
      ),
      { status: 502 }
    );
  }

  const root = parse(html);

  // Remove noise elements
  REMOVE_TAGS.forEach((tag) => root.querySelectorAll(tag).forEach((el) => el.remove()));

  // Remove common cookie/banner divs by class or id fragments
  root.querySelectorAll('[class],[id]').forEach((el) => {
    const cls = (el.getAttribute('class') || '') + (el.getAttribute('id') || '');
    if (REMOVE_ATTRS.some((kw) => cls.toLowerCase().includes(kw))) el.remove();
  });

  // Prefer <main>, then <article>, then whole body
  const container =
    root.querySelector('main') ||
    root.querySelector('article') ||
    root.querySelector('body') ||
    root;

  // Walk block-level elements and collect their direct text
  const BLOCK_TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'td', 'th', 'blockquote', 'figcaption']);
  const lines = [];

  function walk(node) {
    if (!node.childNodes) return;
    for (const child of node.childNodes) {
      const tag = child.tagName?.toLowerCase();
      if (BLOCK_TAGS.has(tag)) {
        const text = child.text?.replace(/\s+/g, ' ').trim();
        if (text && text.length > 2) lines.push(text);
      } else {
        walk(child);
      }
    }
  }
  walk(container);

  let text = lines.join('\n');

  // Fallback: plain text dump if block extraction yielded too little
  if (text.trim().length < 100) {
    text = container.text || '';
  }

  // Clean up
  text = text
    .replace(/\0/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const truncated = truncateText(text, 40_000);

  return { text: truncated, charCount: truncated.length };
}
