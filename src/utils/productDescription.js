// Splits a product description (already cleaned by sanitizeHtml) into the
// two parts the product page shows separately:
//   - the story: the opening text about the design (shown under "Product
//     description"), kept as HTML;
//   - the details: the maker's fabric, features and care lines (shown under
//     "Product details & composition"), as plain-text groups.
//
// Printify descriptions come in a few shapes, all seen in the shop:
//   "<p>story ... <strong>Disclaimer</strong>: - ... </p><p>.: 50% cotton ...</p>"
//   "story<br/><br/>Product features<br/>- ...<br/><br/>Care instructions<br/>- ..."
//   hand-written HTML with no maker details at all.
// The details start at the first "Disclaimer", "Product features", "Care
// instructions" or ".:" line. When none is found, the whole description is
// the story and there are no details. Every line shown comes from the
// description itself; only the group headings are standardised (Printify's
// "Disclaimer" is shown as "Please note").

const DETAILS_START = [
  /<strong>\s*Disclaimer/i,
  /Product features/i,
  /Care instructions/i,
  /(?:^|<br\s*\/?>|<p>)\s*\.:/i,
];

const HEADINGS = [
  { key: "features", test: /^product features\s*:?$/i, label: "Product features" },
  { key: "care", test: /^care instructions\s*:?$/i, label: "Care instructions" },
  { key: "disclaimer", test: /^disclaimer\s*:?$/i, label: "Please note" },
];

// Shown in this order whatever order the description used.
const ORDER = ["features", "care", "other", "disclaimer"];

// HTML -> lines of text (one per paragraph, line break or list item).
function htmlToLines(html) {
  const marked = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|h2|h3|h4)>/gi, "\n")
    .replace(/<li>/gi, "\n- ");

  // DOMParser (in the browser) also turns entities such as &amp; back into
  // characters; the fallback only strips tags.
  const text =
    typeof DOMParser !== "undefined"
      ? new DOMParser().parseFromString(marked, "text/html").body.textContent || ""
      : marked.replace(/<[^>]*>/g, "");

  return text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function toGroups(lines) {
  const groups = [];
  let current = null;

  const open = (key, label) => {
    current = { key, label, items: [] };
    groups.push(current);
  };

  for (const line of lines) {
    const heading = HEADINGS.find((entry) => entry.test.test(line));

    if (heading) {
      open(heading.key, heading.label);
      continue;
    }

    // ".:" lines are the maker's feature list, even when they follow the
    // disclaimer in the description.
    if (/^\.:/.test(line) && (!current || current.key !== "features")) {
      open("features", "Product features");
    }

    if (!current) open("other", "");

    const item = line.replace(/^(\.:|-|•)\s*/, "").trim();

    if (item) current.items.push(item);
  }

  return groups
    .filter((group) => group.items.length > 0)
    .sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
}

export function splitDescription(safeHtml = "") {
  const html = String(safeHtml || "");
  let start = -1;

  for (const pattern of DETAILS_START) {
    const match = pattern.exec(html);
    if (match && (start === -1 || match.index < start)) start = match.index;
  }

  if (start === -1) return { storyHtml: html, details: [] };

  const storyHtml = html
    .slice(0, start)
    .replace(/(\s|<br\s*\/?>|<p>|<\/p>)+$/i, "")
    .trim();

  return { storyHtml, details: toGroups(htmlToLines(html.slice(start))) };
}
