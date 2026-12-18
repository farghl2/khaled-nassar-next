/**
 * IP ranges in CIDR form (`192.0.2.0/24`, `2001:db8::/32`), for checking that a crawler's request comes
 * from the addresses its company publishes (A-STATS-17, spec 11 §3.5). Pure: no network, no node:net.
 */

type Parsed = { version: 4 | 6; value: bigint };

function parseIpv4(text: string): bigint | null {
  const parts = text.split(".");
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const byte = Number(part);
    if (byte > 255) return null;
    value = (value << 8n) | BigInt(byte);
  }
  return value;
}

function parseIpv6(text: string): bigint | null {
  if (!/^[0-9a-f:.]+$/i.test(text) || text.split("::").length > 2) return null;
  const [head = "", tail] = text.split("::");
  const groups = (part: string) => (part === "" ? [] : part.split(":"));
  let headGroups = groups(head);
  let tailGroups = tail === undefined ? [] : groups(tail);
  // An IPv4 tail (::ffff:192.0.2.1) counts as two groups.
  const last = (tail === undefined ? headGroups : tailGroups).at(-1);
  if (last?.includes(".")) {
    const v4 = parseIpv4(last);
    if (v4 === null) return null;
    const pair = [((v4 >> 16n) & 0xffffn).toString(16), (v4 & 0xffffn).toString(16)];
    if (tail === undefined) headGroups = [...headGroups.slice(0, -1), ...pair];
    else tailGroups = [...tailGroups.slice(0, -1), ...pair];
  }
  const missing = 8 - headGroups.length - tailGroups.length;
  if (tail === undefined ? missing !== 0 : missing < 1) return null;
  const all = [...headGroups, ...Array<string>(tail === undefined ? 0 : missing).fill("0"), ...tailGroups];
  let value = 0n;
  for (const group of all) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
    value = (value << 16n) | BigInt(parseInt(group, 16));
  }
  return value;
}

/** An IPv4 or IPv6 address as a number, or null when it isn't one. IPv4-mapped IPv6 counts as IPv4. */
export function parseIp(text: string): Parsed | null {
  const trimmed = text.trim();
  const v4 = parseIpv4(trimmed);
  if (v4 !== null) return { version: 4, value: v4 };
  const v6 = parseIpv6(trimmed);
  if (v6 === null) return null;
  if (v6 >> 32n === 0xffffn) return { version: 4, value: v6 & 0xffffffffn };
  return { version: 6, value: v6 };
}

/** Is the address inside the CIDR range? A malformed range never matches. */
export function inRange(ip: string, cidr: string): boolean {
  const [base, bitsText] = cidr.split("/");
  const address = parseIp(ip);
  const network = base ? parseIp(base) : null;
  if (!address || !network || address.version !== network.version) return false;
  const width = network.version === 4 ? 32 : 128;
  const bits = bitsText === undefined ? width : Number(bitsText);
  if (!Number.isInteger(bits) || bits < 0 || bits > width) return false;
  const shift = BigInt(width - bits);
  return address.value >> shift === network.value >> shift;
}

export function inAnyRange(ip: string, ranges: readonly string[]): boolean {
  return ranges.some((cidr) => inRange(ip, cidr));
}
