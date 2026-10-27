import { describe, it, expect } from "vitest";
import { formatBytes } from "@/lib/image-compression";

describe("formatBytes", () => {
  it("formats 0 bytes", () => {
    expect(formatBytes(0)).toBe("0 B");
  });

  it("formats bytes under 1KB", () => {
    expect(formatBytes(500)).toBe("500 B");
  });

  it("formats kilobytes", () => {
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(250 * 1024)).toBe("250.0 KB");
  });

  it("formats megabytes", () => {
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2.50 MB");
  });
});
