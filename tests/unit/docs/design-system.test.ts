// @vitest-environment node
// Checks the code against the design system in DESIGN.md. When a check fails,
// use a token or update DESIGN.md (see "Adding a token" there), not this test.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { OVERLAY_TOKENS } from "../../../src/overlay.js";

vi.mock("webextension-polyfill", () => ({ default: {} }));

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

function read(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function withoutComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function readTokens(css: string): Map<string, string> {
  return new Map(
    [...css.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
}

const tokensCss = withoutComments(read("src/tokens.css"));
const uiCss = withoutComments(read("src/ui.css"));
const design = read("DESIGN.md");
const preview = read("docs/design-preview.html");

const LIGHT_DARK = /light-dark\(((?:[^(),]|\([^)]*\))+),\s*((?:[^(),]|\([^)]*\))+)\)/g;

// The tokens as they are in one mode. Media queries, such as reduced motion, are left out.
function tokensIn(mode: "light" | "dark"): Map<string, string> {
  const [baseCss] = tokensCss.split("@media");
  return readTokens(baseCss.replace(LIGHT_DARK, mode === "light" ? "$1" : "$2"));
}

const light = tokensIn("light");
const modes = { light, dark: tokensIn("dark") };
const tokenNames = [...light.keys()].sort();

function varsIn(text: string): string[] {
  return [...new Set([...text.matchAll(/var\((--[a-z0-9-]+)/g)].map(([, name]) => name))].sort();
}

describe("tokens", () => {
  it("are all described in DESIGN.md, which names no others", () => {
    const named = [...design.matchAll(/`(--[a-z0-9-]+)`/g)].map(([, name]) => name);
    expect([...new Set(named)].sort()).toEqual(tokenNames);
  });

  it("are all shown in the preview, which uses no others", () => {
    expect(varsIn(preview).filter((name) => !light.has(name))).toEqual([]);
    expect(tokenNames.filter((name) => !preview.includes(name))).toEqual([]);
  });

  it("are all used by ui.css, which uses no others", () => {
    expect(varsIn(uiCss)).toEqual(tokenNames);
  });

  it("give every color a dark value", () => {
    const sameInBothModes = ["--color-scrim"];
    const missing = tokenNames.filter(
      (name) =>
        name.startsWith("--color-") &&
        modes.dark.get(name) === light.get(name) &&
        !sameInBothModes.includes(name),
    );
    expect(missing, "Use light-dark(light value, dark value)").toEqual([]);
    expect(tokensCss, "Use light-dark() instead").not.toContain("prefers-color-scheme");
  });
});

describe("contrast pairs in DESIGN.md", () => {
  function luminance(hex: string): number {
    const channels = [1, 3, 5].map((start) => {
      const value = parseInt(hex.slice(start, start + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }

  function contrast(first: string, second: string): number {
    const [darker, lighter] = [luminance(first), luminance(second)].sort((a, b) => a - b);
    return (lighter + 0.05) / (darker + 0.05);
  }

  const pairs = [
    ...design.matchAll(
      /^\|\s*`(--color-[\w-]+)`\s*\|\s*`(--color-[\w-]+)`\s*\|\s*([\d.]+)\s*\|$/gm,
    ),
  ].map(([, foreground, background, minimum]) => ({ foreground, background, minimum }));

  it("exist", () => {
    expect(pairs.length).toBeGreaterThan(0);
  });

  describe.each(Object.entries(modes))("in %s mode", (_mode, tokens) => {
    it.each(pairs)(
      "$foreground on $background is at least $minimum",
      ({ foreground, background, minimum }) => {
        const colors = [tokens.get(foreground) ?? "", tokens.get(background) ?? ""];
        for (const color of colors) {
          expect(color).toMatch(/^#[0-9a-f]{6}$/);
        }
        expect(contrast(colors[0], colors[1])).toBeGreaterThanOrEqual(Number(minimum));
      },
    );
  });
});

describe("raw values", () => {
  // What a declaration may contain besides tokens. Layout properties, such as
  // width and grid-template-columns, aren't listed and may use plain numbers.
  const rules: Array<[RegExp, string[]]> = [
    [
      /^(color|background|background-color|fill|stroke|accent-color|box-shadow|text-shadow|border(-(top|right|bottom|left))?(-color)?|outline(-color)?)$/,
      ["none", "currentColor", "inherit", "0", "1px", "2px", "4px", "solid", "dashed"],
    ],
    [
      /^(font|font-size|font-family|font-weight|line-height|border(-[a-z]+)*-radius)$/,
      ["inherit", "0", "1"],
    ],
    [/^(padding|margin|gap|row-gap|column-gap)(-[a-z]+)*$/, ["0", "auto", "-1px"]],
    [/^(transition|animation)(-[a-z]+)*$/, ["none", "opacity", "transform", "ease"]],
  ];

  it("don't appear in ui.css where a token belongs", () => {
    const raw = [...uiCss.matchAll(/(?<=[{;]\s*)([a-z-]+):\s*([^;{}]+);/g)]
      .filter(([, property, value]) => {
        const allowed = rules.find(([pattern]) => pattern.test(property))?.[1];
        const rest = value.replace(/var\(--[a-z0-9-]+\)/g, " ").split(/[\s,]+/);
        return allowed && rest.some((part) => part !== "" && !allowed.includes(part));
      })
      .map(([declaration]) => declaration);
    expect(raw, "Use a token from src/tokens.css").toEqual([]);
  });

  it("only appear as colors in scripts and pages where DESIGN.md can't reach", () => {
    const found: Record<string, string[]> = {};
    for (const entry of readdirSync(path.join(repoRoot, "src"), { recursive: true })) {
      const file = `src/${String(entry).replaceAll("\\", "/")}`;
      if (!/\.(ts|html)$/.test(file)) {
        continue;
      }
      const colors = read(file).match(/(?<=["'`]|:\s*)#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\([^)]*\)/gi);
      if (colors) {
        found[file] = [...new Set(colors)].sort();
      }
    }

    expect(found).toEqual({
      // Black behind a video in fullscreen and theater mode.
      "src/content/fullscreen.ts": ["#000"],
      "src/content/theater.ts": ["rgba(0, 0, 0, 0.9)"],
      // Fills that came with the icon files, and the live dot. CSS recolors the ones in settings.
      "src/icons.ts": ["#000", "#ff3b30", "#fff"],
      "src/quick-settings-popup.html": ["#000"],
      // OVERLAY_TOKENS.
      "src/overlay.ts": ["#ffffff", "rgba(0, 0, 0, 0.3)", "rgba(0, 0, 0, 0.6)"],
    });
  });
});

describe("values kept in two places", () => {
  it("match between the overlay and the settings UI", () => {
    expect(OVERLAY_TOKENS.font).toBe(light.get("--font-ui"));
    expect(OVERLAY_TOKENS.radius).toBe(light.get("--radius-lg"));
    expect(OVERLAY_TOKENS.weight).toBe(light.get("--weight-bold"));
    expect(OVERLAY_TOKENS.leading).toBe(light.get("--leading-tight"));
  });

  it("match between the overlay and its preview", () => {
    for (const value of Object.values(OVERLAY_TOKENS)) {
      expect(preview.replace(/\s+/g, " ")).toContain(value);
    }
  });

  it("match between the toast's animation and the script that removes it", () => {
    const exitMs = read("src/status-toast.ts").match(/STATUS_TOAST_EXIT_MS = (\d+)/)?.[1];
    expect(`${exitMs}ms`).toBe(light.get("--motion-toast"));
  });
});

describe("icons", () => {
  const paths = (text: string) => [...text.matchAll(/\sd="([^"]+)"/g)].map(([, d]) => d);
  const iconDir = "assets/material-icons";
  const known = new Set(
    readdirSync(path.join(repoRoot, iconDir))
      .filter((file) => file.endsWith(".svg"))
      .flatMap((file) => paths(read(`${iconDir}/${file}`))),
  );

  it.each([
    "src/icons.ts",
    "src/quick-settings-popup.html",
    "src/advanced-settings-page.html",
    "docs/design-preview.html",
  ])("in %s come from assets/material-icons", (file) => {
    expect(paths(read(file)).filter((d) => !known.has(d))).toEqual([]);
  });
});
