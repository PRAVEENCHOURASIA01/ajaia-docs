import { describe, expect, it } from "vitest";
import { importFile } from "../src/lib/importers";
import { buildSampleDocx } from "../scripts/make-sample-docx.mjs";
import { createSessionToken, verifySessionToken } from "../src/lib/session";

describe("file import", () => {
  it("converts markdown headings, emphasis and lists into editor HTML", async () => {
    const md = "# Launch notes\n\nThis is **bold** and *italic*.\n\n- one\n- two\n\n1. first\n2. second\n";
    const result = await importFile("launch_notes.md", Buffer.from(md));
    expect(result.title).toBe("launch notes");
    expect(result.html).toContain("<h1>Launch notes</h1>");
    expect(result.html).toContain("<strong>bold</strong>");
    expect(result.html).toContain("<em>italic</em>");
    expect(result.html).toMatch(/<ul>\s*<li>one<\/li>/);
    expect(result.html).toMatch(/<ol>\s*<li>first<\/li>/);
  });

  it("escapes markup in plain text and keeps paragraph breaks", async () => {
    const result = await importFile("notes.txt", Buffer.from("Hello <script>x</script>\n\nSecond para"));
    expect(result.html).toBe("<p>Hello &lt;script&gt;x&lt;/script&gt;</p><p>Second para</p>");
  });

  it("strips script and event handlers from markdown with embedded HTML", async () => {
    const result = await importFile("x.md", Buffer.from('Hi <img src=x onerror="alert(1)"><script>bad()</script>'));
    expect(result.html).not.toMatch(/script|onerror|img/);
  });

  it("imports a real .docx file", async () => {
    const buf = await buildSampleDocx();
    const result = await importFile("project-brief.docx", buf);
    expect(result.html).toContain("<h1>");
    expect(result.html).toContain("<strong>");
    expect(result.html).toContain("<li>");
  });

  it("rejects unsupported, empty and fake files with clear errors", async () => {
    await expect(importFile("photo.png", Buffer.from("x"))).rejects.toMatchObject({ status: 415 });
    await expect(importFile("empty.txt", Buffer.alloc(0))).rejects.toMatchObject({ status: 400 });
    await expect(importFile("fake.docx", Buffer.from("not a zip"))).rejects.toMatchObject({ status: 400 });
    await expect(importFile("big.txt", Buffer.alloc(3 * 1024 * 1024, 97))).rejects.toMatchObject({ status: 413 });
  });
});

describe("session tokens", () => {
  it("round-trips a valid token and rejects tampering and expiry", () => {
    const token = createSessionToken("u_alice");
    expect(verifySessionToken(token)).toBe("u_alice");
    expect(verifySessionToken(token.replace("u_alice", "u_bob"))).toBeNull();
    expect(verifySessionToken(token, Date.now() + 8 * 24 * 3600 * 1000)).toBeNull();
    expect(verifySessionToken("garbage")).toBeNull();
  });
});
