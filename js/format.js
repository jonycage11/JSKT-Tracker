// Money and date formatting. Pure functions, no browser APIs, so they can be tested in Node.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Indian grouping: 1,00,000 (last three digits, then pairs).
function groupIndian(intString) {
  if (intString.length <= 3) return intString;
  const last3 = intString.slice(-3);
  const rest = intString.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return rest + ',' + last3;
}

// 58500 -> "₹585", 91643 -> "₹916.43", -5000 -> "-₹50". Pass {decimals:true} to always show paise.
export function formatRupees(paise, { decimals = false } = {}) {
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  let out = '₹' + groupIndian(String(rupees));
  if (decimals || rem !== 0) out += '.' + String(rem).padStart(2, '0');
  return (negative ? '-' : '') + out;
}

// "1,200.50" -> 120050. Returns null for empty, zero, negative or invalid input.
// Works on the text directly (no floating point).
export function parseAmountToPaise(text) {
  const s = String(text ?? '').replace(/[,\s₹]/g, '');
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const paise = parseInt(m[1], 10) * 100 + (m[2] ? parseInt(m[2].padEnd(2, '0'), 10) : 0);
  return paise > 0 && Number.isSafeInteger(paise) ? paise : null;
}

const pad2 = (n) => String(n).padStart(2, '0');

// Local calendar date as YYYY-MM-DD. Never uses toISOString (that is UTC).
export function localDateString(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function monthKey(dateString) {
  return dateString.slice(0, 7);
}

export function parseDate(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// "2026-06-24" -> "Wed, 24 Jun 2026"
export function formatDateLong(dateString) {
  const d = parseDate(dateString);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// "2026-06" -> "June 2026"
export function formatMonth(key) {
  const [y, m] = key.split('-').map(Number);
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  return `${names[m - 1]} ${y}`;
}

// "2026-06-24" -> "24 Jun 2026"
export function formatDateShort(dateString) {
  const d = parseDate(dateString);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
