import { describe, expect, it } from "vitest";

import { parsePageInfo } from "./page-info";

describe("parsePageInfo", () => {
  it("prefers apple-touch-icon and og:site_name, resolving relative URLs", () => {
    const html = `<html><head>
      <title>  Repo &amp; Stuff
      </title>
      <meta property="og:site_name" content="GitHub">
      <link rel="icon" href="/favicon-16.png" sizes="16x16">
      <link rel="apple-touch-icon" href="/touch.png">
    </head></html>`;
    expect(parsePageInfo(html, "https://github.com/a/b")).toEqual({
      siteName: "GitHub",
      title: "Repo & Stuff",
      icon: "https://github.com/touch.png",
    });
  });

  it("picks the largest rel=icon and falls back to /favicon.ico", () => {
    const html = `<link rel='icon' href='a.png' sizes='16x16'><link rel="shortcut icon" href="b.png" sizes="64x64">`;
    expect(parsePageInfo(html, "https://x.example/dir/").icon).toBe("https://x.example/dir/b.png");
    expect(parsePageInfo("<title>T</title>", "https://y.example/p").icon).toBe("https://y.example/favicon.ico");
  });
});
