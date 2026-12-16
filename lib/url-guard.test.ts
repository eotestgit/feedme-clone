import { describe, expect, test } from "vitest";

import { parseHttpUrl } from "@/lib/http-url";
import { isBlockedAddress } from "@/lib/url-guard";

describe("parseHttpUrl", () => {
  test("http와 https URL만 받는다", () => {
    expect(parseHttpUrl("https://example.com/a")?.hostname).toBe("example.com");
    expect(parseHttpUrl("http://example.com")?.protocol).toBe("http:");
    expect(parseHttpUrl("ftp://example.com")).toBeNull();
    expect(parseHttpUrl("javascript:alert(1)")).toBeNull();
    expect(parseHttpUrl("not a url")).toBeNull();
    expect(parseHttpUrl("")).toBeNull();
  });
});

describe("isBlockedAddress", () => {
  test.each([
    "127.0.0.1",
    "127.1.2.3",
    "10.0.0.5",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "0.0.0.0",
    "100.64.0.1",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "::ffff:7f00:1",
    "::7f00:1",
    "::a00:1",
    "64:ff9b::7f00:1",
    "64:ff9b::a9fe:a9fe",
    "2002:7f00:1::",
    "2002:c0a8:101::1",
  ])("%s 는 막는다", (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  test.each(["93.184.216.34", "172.32.0.1", "8.8.8.8", "2606:4700::1111", "::ffff:8.8.8.8", "64:ff9b::808:808", "2002:808:808::1"])(
    "%s 는 허용한다",
    (ip) => {
      expect(isBlockedAddress(ip)).toBe(false);
    },
  );

  test("IP 형식이 아니면 막는다", () => {
    expect(isBlockedAddress("example.com")).toBe(true);
  });
});
