// lib/commissionCard.js
// The numbered card that goes in the box with a commission: A6, landscape.
// Two lines are left for handwriting, so no customer name is ever stored.

import { commissionNumber, monthLabel } from './commissionPlaces.js';

const escapeXml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Up to two lines of about `max` characters, broken between words. */
function wrap(text, max = 30) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = lines.at(-1);
    if (line && line.length + word.length + 1 > max && lines.length < 2) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines.map((line) => (line.length > max + 8 ? `${line.slice(0, max + 7)}…` : line));
}

export function commissionCardSvg({ number, year, month, piece }) {
  const serif = `font-family="Georgia, 'Times New Roman', serif"`;
  // Georgia draws 0 like the letter o, so the number uses Times.
  const numerals = `font-family="'Times New Roman', Times, serif"`;
  const sans = `font-family="Poppins, 'Segoe UI', Arial, sans-serif"`;
  const lines = wrap(piece);
  const pieceText = lines
    .map((line, i) => `<text x="88" y="${(lines.length === 1 ? 545 : 515) + i * 58}" ${serif} font-size="46" fill="#3b1725">${escapeXml(line)}</text>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1480 1050" width="1480" height="1050" role="img" aria-label="Commission No. ${commissionNumber(number)}, ${year}">
<rect width="1480" height="1050" fill="#fffaf3"/>
<rect x="34" y="34" width="1412" height="982" rx="22" fill="none" stroke="#c43163" stroke-width="3" stroke-dasharray="20 13" stroke-linecap="round"/>
<text x="88" y="142" ${serif} font-style="italic" font-size="56" fill="#3b1725">Nidsscrochet</text>
<text x="1392" y="138" ${sans} font-size="28" text-anchor="end" fill="#684d57">${escapeXml(monthLabel(month))}</text>
<text x="88" y="322" ${sans} font-size="30" fill="#b0305a">Commission</text>
<text x="84" y="436" ${numerals} font-size="124" fill="#3b1725">No. ${commissionNumber(number)}<tspan font-size="50" fill="#684d57" dx="26">${year}</tspan></text>
${pieceText}
<text x="88" y="724" ${sans} font-size="27" fill="#684d57">Made for</text>
<path d="M232 730H1392" stroke="#3b1725" stroke-opacity=".28" stroke-width="2"/>
<text x="88" y="822" ${sans} font-size="27" fill="#684d57">Because</text>
<path d="M232 828H1392" stroke="#3b1725" stroke-opacity=".28" stroke-width="2"/>
<text x="88" y="944" ${serif} font-style="italic" font-size="32" fill="#3b1725">Made one at a time, by hand. No two come out exactly alike.</text>
</svg>`;
}
