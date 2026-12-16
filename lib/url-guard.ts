import { isIP } from "node:net";

function isBlockedIPv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/** IPv6 문자열을 16비트 그룹 8개로 펼친다. 끝의 점 표기 IPv4도 처리한다. */
function expandIPv6(ip: string): number[] {
  let text = ip.toLowerCase().split("%")[0];
  const dotted = text.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const [a, b, c, d] = dotted[2].split(".").map(Number);
    text = `${dotted[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head, tail] = text.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail === undefined ? [] : tail ? tail.split(":") : [];
  const fill = tail === undefined ? 0 : 8 - headGroups.length - tailGroups.length;
  return [...headGroups, ...Array(fill).fill("0"), ...tailGroups].map((g) => parseInt(g, 16));
}

function ipv4From(hi: number, lo: number): string {
  return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
}

/** 루프백, 사설망, 링크 로컬 주소이거나 IP 형식이 아니면 true. */
export function isBlockedAddress(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return isBlockedIPv4(ip);
  if (kind !== 6) return true;

  const g = expandIPv6(ip);
  const leadingZeros = g.slice(0, 5).every((x) => x === 0);

  // ::/96 (미지정, 루프백, IPv4 호환)은 모두 막는다.
  if (leadingZeros && g[5] === 0) return true;
  // IPv4-mapped ::ffff:a.b.c.d
  if (leadingZeros && g[5] === 0xffff) return isBlockedIPv4(ipv4From(g[6], g[7]));
  // NAT64 64:ff9b::/96 에 담긴 IPv4
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) {
    return isBlockedIPv4(ipv4From(g[6], g[7]));
  }
  // 6to4 2002:AABB:CCDD::/48 에 담긴 IPv4
  if (g[0] === 0x2002) return isBlockedIPv4(ipv4From(g[1], g[2]));

  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10
  return false;
}
