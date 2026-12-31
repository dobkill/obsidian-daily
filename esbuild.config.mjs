import esbuild from "esbuild";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const prod = process.argv.includes("--watch") === false;
const watch = process.argv.includes("--watch");
const outdir = "project-manager";
const bundledMain = path.join(outdir, "main.js");
const stylesDir = path.join("src", "styles");

async function buildModularStyles() {
  const entries = (await readdir(stylesDir))
    .filter((file) => file.endsWith(".css"))
    .sort((a, b) => a.localeCompare(b));
  const chunks = await Promise.all(
    entries.map(async (file) => {
      const content = await readFile(path.join(stylesDir, file), "utf8");
      return `/* --- ${file} --- */\n${content.trim()}\n`;
    })
  );
  const banner = "/* Auto-generated from src/styles/*.css — Scheme B Warm Editorial Paper Theme */\n\n";
  const combined = banner + chunks.join("\n");
  await writeFile("styles.css", combined, "utf8");
  await writeFile(path.join(outdir, "styles.css"), combined, "utf8");
}

async function prepareOutputFiles() {
  await mkdir(outdir, { recursive: true });
  await buildModularStyles();
  await copyFile("manifest.json", path.join(outdir, "manifest.json"));
}

async function syncRootMain() {
  await buildModularStyles();
  await copyFile(bundledMain, "main.js");
}

const ctx = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: [
    "obsidian",
    "electron",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr"
  ],
  format: "cjs",
  target: "es2020",
  loader: {
    ".md": "text"
  },
  logLevel: "info",
  sourcemap: prod ? false : "inline",
  treeShaking: true,
  outfile: bundledMain,
  plugins: [
    {
      name: "sync-root-main",
      setup(build) {
        build.onEnd(async (result) => {
          if (result.errors.length === 0) {
            await syncRootMain();
          }
        });
      }
    }
  ]
});

if (watch) {
  await prepareOutputFiles();
  await ctx.watch();
} else {
  await prepareOutputFiles();
  await ctx.rebuild();
  await ctx.dispose();
}
