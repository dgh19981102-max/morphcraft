/**
 * 一键配置 MorphCraft / TrailPulse / GearLoop 三个独立源站的交叉地址，
 * 并调用官方 build_network.mjs 重新生成全部 .network.json、.well-known 和 bridge/ 文件。
 *
 * 用法：
 *   node scripts/configure-origins.mjs --mode local
 *   node scripts/configure-origins.mjs --morphcraft https://morphcraft.pages.dev --trailpulse https://trailpulse.pages.dev --gearloop https://gearloop.pages.dev
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUILD_SCRIPT = path.join(
  ROOT,
  "vendor/agentic-web/skills/agentify-website/scripts/build_network.mjs"
);

function parseArgs(argv) {
  const opts = {
    mode: "custom",
    morphcraft: "http://127.0.0.1:8080",
    trailpulse: "http://localhost:8081",
    gearloop: "http://[::1]:8083",
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--mode") opts.mode = argv[++i];
    else if (a === "--morphcraft") opts.morphcraft = argv[++i].replace(/\/$/, "");
    else if (a === "--trailpulse") opts.trailpulse = argv[++i].replace(/\/$/, "");
    else if (a === "--gearloop") opts.gearloop = argv[++i].replace(/\/$/, "");
  }
  return opts;
}

function updateJson(filePath, mutator) {
  const data = JSON.parse(readFileSync(filePath, "utf8"));
  mutator(data);
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const mcOrigin = new URL(opts.morphcraft).origin;
  const tpOrigin = new URL(opts.trailpulse).origin;
  const glOrigin = new URL(opts.gearloop).origin;
  const tpNetworkUrl = `${opts.trailpulse}/trailpulse_conditions`;
  const glNetworkUrl = `${opts.gearloop}/gearloop_coop`;

  // 1. 更新 MorphCraft agent-manifest.json
  updateJson(path.join(ROOT, "sites/morphcraft/agent-manifest.json"), (m) => {
    m.allowed_peers = [tpOrigin, glOrigin];
  });

  // 2. 更新 MorphCraft links.json
  updateJson(path.join(ROOT, "sites/morphcraft/links.json"), (l) => {
    l.networks.morphcraft_store = {
      trailpulse_conditions: tpNetworkUrl,
      gearloop_coop: glNetworkUrl,
    };
  });

  // 3. 更新 MorphCraft morphcraft_store.hocon 中的 link_labels 与 front_man tools (保留 HOCON 三引号格式)
  const hoconPath = path.join(ROOT, "sites/morphcraft/morphcraft_store.hocon");
  let hoconText = readFileSync(hoconPath, "utf8");
  hoconText = hoconText.replace(
    /"link_labels":\s*\{[\s\S]*?\}/,
    `"link_labels": {\n        "${tpNetworkUrl}": "TrailPulse Conditions",\n        "${glNetworkUrl}": "GearLoop Co-op"\n    }`
  );
  hoconText = hoconText.replace(
    /"tools":\s*\[\s*\n\s*"kit_engineer"[\s\S]*?\n\s{12}\]/,
    `"tools": [\n                "kit_engineer",\n                "privacy_auditor",\n                "${tpNetworkUrl}",\n                "${glNetworkUrl}"\n            ]`
  );
  writeFileSync(hoconPath, hoconText);

  // 4. 更新 MorphCraft js/peer-config.js
  writeFileSync(
    path.join(ROOT, "sites/morphcraft/js/peer-config.js"),
    `/**\n * MorphCraft 联邦对端节点配置 (由 scripts/configure-origins.mjs 统一维护)\n */\nexport const PEER_ENDPOINTS = {\n  trailpulse: {\n    networkUrl: "${tpNetworkUrl}",\n    origin: "${tpOrigin}",\n    manifestUrl: "${opts.trailpulse}/agent-manifest.json",\n    bridgeUrl: "${opts.trailpulse}/bridge/action-bridge.html",\n    brand: "TrailPulse Conditions",\n  },\n  gearloop: {\n    networkUrl: "${glNetworkUrl}",\n    origin: "${glOrigin}",\n    manifestUrl: "${opts.gearloop}/agent-manifest.json",\n    bridgeUrl: "${opts.gearloop}/bridge/action-bridge.html",\n    brand: "GearLoop Co-op",\n  },\n};\n`
  );

  // 5. 精确更新 GearLoop write-window.js 中的唯一允许写调用者白名单 (严禁 "*")
  const wwPath = path.join(ROOT, "sites/gearloop/bridge/write-window.js");
  let ww = readFileSync(wwPath, "utf8");
  ww = ww.replace(
    /static CALLERS = \[[\s\S]*?\];/,
    `static CALLERS = [\n    "${mcOrigin}",\n  ];`
  );
  writeFileSync(wwPath, ww);

  // 6. 调用官方 build_network.mjs 编译并校验全部 3 个站点
  const sites = [
    ["sites/trailpulse/trailpulse_conditions.hocon", "sites/trailpulse/agent-manifest.json"],
    ["sites/gearloop/gearloop_coop.hocon", "sites/gearloop/agent-manifest.json"],
    ["sites/morphcraft/morphcraft_store.hocon", "sites/morphcraft/agent-manifest.json"],
  ];
  for (const [h, man] of sites) {
    console.log(`\n=== Building ${h} ===`);
    execFileSync(process.execPath, [BUILD_SCRIPT, path.join(ROOT, h), "--manifest", path.join(ROOT, man)], {
      stdio: "inherit",
    });
    console.log(`=== Checking ${h} ===`);
    execFileSync(
      process.execPath,
      [BUILD_SCRIPT, path.join(ROOT, h), "--manifest", path.join(ROOT, man), "--check"],
      { stdio: "inherit" }
    );
  }
}

main();
