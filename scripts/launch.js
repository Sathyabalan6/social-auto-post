const { spawn, spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const root = path.resolve(__dirname, "..");
const url = "http://127.0.0.1:3210";

async function ready(base) {
  let incompatible = false;
  const options = () => ({
    redirect: "error",
    signal: AbortSignal.timeout(2000),
  });
  try {
    const res = await fetch(base + "/healthz", options());
    if (res.ok && (await res.json()).ok === true) {
      const index = await fetch(base + "/", options());
      if (index.ok && (await index.text()).includes("<title>SocialPulse")) {
        if (res.headers.get("X-SocialPulse-API") === "2") return true;
        incompatible = true;
      }
    }
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED") return false;
  }
  if (incompatible)
    throw Error(
      "An older SocialPulse server is running. Keep any unsaved forms open and copy their contents before restarting the local server. Reopen SocialPulse after restarting. No process was stopped.",
    );
  throw Error(
    "Cannot verify SocialPulse at " +
      base +
      ". Check for another program on this port or a missing web build. No process was stopped.",
  );
}
async function launch(base, start) {
  if (await ready(base)) return;
  const child = start();
  let failed = false;
  child.once("error", () => {
    failed = true;
  });
  child.unref();
  for (let attempt = 0; attempt < 80; attempt++) {
    await wait(250);
    if (await ready(base)) return;
    if (failed || child.exitCode !== null || child.signalCode) break;
  }
  throw Error(
    "SocialPulse did not start. Run npm start in the project folder to see the startup error.",
  );
}
function start() {
  if (Number(process.versions.node.split(".")[0]) < 24)
    throw Error("Install Node.js 24 to start SocialPulse.");
  if (!existsSync(path.join(root, "node_modules/express")))
    throw Error("Run npm ci in the project folder once, then try again.");
  if (!existsSync(path.join(root, "dist/index.html"))) {
    console.log("Preparing SocialPulse for first use...");
    if (
      spawnSync("cmd.exe", ["/d", "/c", "npm run build"], {
        cwd: root,
        stdio: "inherit",
      }).status !== 0
    )
      throw Error("The web build failed. Check the messages above.");
  }
  return spawn(process.execPath, ["src/server.js"], {
    cwd: root,
    detached: true,
    windowsHide: true,
    stdio: "ignore",
  });
}
if (require.main === module) {
  launch(url, start)
    .then(() => {
      if (
        spawnSync("cmd.exe", ["/d", "/c", "start", url], { windowsHide: true })
          .status !== 0
      )
        throw Error("SocialPulse is ready. Open " + url + " in your browser.");
    })
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
module.exports = { launch };
