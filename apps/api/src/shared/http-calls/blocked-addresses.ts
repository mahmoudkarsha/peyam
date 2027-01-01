import { BlockList, isIP } from "node:net";

/** Addresses that aren't the public internet: our own network, this machine, and what a cloud puts next to it. */
const NOT_PUBLIC_V4: readonly (readonly [string, number])[] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // shared by the customers of a provider
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // the metadata service of clouds
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

/** Parts of the public range of IPv6 that lead somewhere else: Teredo, and the examples in documents. */
const NOT_PUBLIC_V6: readonly (readonly [string, number])[] = [
  ["2001::", 32],
  ["2001:db8::", 32],
];

const blocked = new BlockList();
for (const [net, bits] of NOT_PUBLIC_V4) blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of NOT_PUBLIC_V6) blocked.addSubnet(net, bits, "ipv6");
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");

/** Forms of IPv6 that carry an IPv4 address, with the group in which it starts. The IPv4 address then decides. */
const CARRIERS: readonly { starts: readonly number[]; at: number }[] = [
  { starts: [0, 0, 0, 0, 0, 0xffff], at: 6 },
  { starts: [0, 0, 0, 0, 0xffff, 0], at: 6 },
  { starts: [0, 0, 0, 0, 0, 0], at: 6 },
  { starts: [0x64, 0xff9b, 0, 0, 0, 0], at: 6 },
  { starts: [0x2002], at: 1 },
];

/** Whether the app must not connect to this address (SEC-IO-06). A text that is no address is blocked too. */
export function isBlockedAddress(address: string): boolean {
  const ip = address.split("%", 1)[0] ?? "";
  const version = isIP(ip);
  if (version === 4) return blocked.check(ip, "ipv4");
  if (version !== 6) return true;
  const carried = carriedIpv4(ip);
  if (carried !== undefined) return blocked.check(carried, "ipv4");
  return !publicV6.check(ip, "ipv6") || blocked.check(ip, "ipv6");
}

/** The IPv4 address that an IPv6 one carries, if it does. */
function carriedIpv4(ip: string): string | undefined {
  const groups = groupsOf(ip);
  const carrier = CARRIERS.find(({ starts }) =>
    starts.every((group, index) => groups[index] === group),
  );
  return carrier && ipv4In(groups, carrier.at);
}

/** The eight numbers of an IPv6 address. `URL` writes every form in the same way, also one that ends like an IPv4 address. */
function groupsOf(ip: string): number[] {
  const [head = "", tail] = new URL(`http://[${ip}]`).hostname
    .slice(1, -1)
    .split("::");
  const left = head === "" ? [] : head.split(":");
  const right = tail === undefined || tail === "" ? [] : tail.split(":");
  const zeros = Array.from(
    { length: 8 - left.length - right.length },
    () => "0",
  );
  return [...left, ...zeros, ...right].map((group) =>
    Number.parseInt(group, 16),
  );
}

function ipv4In(groups: readonly number[], at: number): string {
  const high = groups[at] ?? 0;
  const low = groups[at + 1] ?? 0;
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
}
