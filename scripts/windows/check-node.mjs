// Used by the Windows command files (1-Setup.cmd, ...): stop with a clear message on an unsupported Node.js.
const [major] = process.versions.node.split(".").map(Number);
if (major < 22) {
  console.log("");
  console.log(`This computer has Node.js ${process.versions.node}. GrowTern needs Node.js 22 or newer.`);
  console.log("Install the LTS version from https://nodejs.org, then run this file again.");
  process.exit(1);
}
if (process.platform === "win32" && process.arch !== "x64" && process.arch !== "arm64") {
  console.log("");
  console.log(`This Node.js is the ${process.arch} version. GrowTern needs the 64-bit (x64) version of Node.js.`);
  console.log("Install the Windows Installer (.msi) 64-bit LTS version from https://nodejs.org, then run this file again.");
  process.exit(1);
}
