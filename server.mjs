// HTTPS server for LAN demos. Phones only allow camera access on HTTPS.
// Usage: npm run build && npm run serve:lan   (or: npm run serve:lan:dev)
import { createServer } from "node:https";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { networkInterfaces } from "node:os";
import next from "next";
import selfsigned from "selfsigned";
import express from "express";
import { ExpressPeerServer } from "peer";

const dev = process.argv.includes("--dev");
const port = Number(process.env.PORT || 3443);

const ips = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === "IPv4" && !n.internal)
  .map((n) => n.address);

// Reuse the certificate while the IP list is unchanged, so phones accept the warning only once.
mkdirSync(".certs", { recursive: true });
const stamp = ips.join(",");
if (!existsSync(".certs/cert.pem") || !existsSync(".certs/ips.txt") || readFileSync(".certs/ips.txt", "utf8") !== stamp) {
  const pems = await selfsigned.generate([{ name: "commonName", value: "athloniq.local" }], {
    algorithm: "sha256",
    notAfterDate: new Date(Date.now() + 365 * 24 * 3600 * 1000),
    extensions: [
      { name: "basicConstraints", cA: false },
      { name: "keyUsage", digitalSignature: true, keyEncipherment: true },
      { name: "extKeyUsage", serverAuth: true },
      {
        name: "subjectAltName",
        altNames: [
          { type: 2, value: "localhost" },
          { type: 7, ip: "127.0.0.1" },
          ...ips.map((ip) => ({ type: 7, ip })),
        ],
      },
    ],
  });
  writeFileSync(".certs/key.pem", pems.private);
  writeFileSync(".certs/cert.pem", pems.cert);
  writeFileSync(".certs/ips.txt", stamp);
}

const app = next({ dev });
const handle = app.getRequestHandler();
await app.prepare();

const server = createServer({ key: readFileSync(".certs/key.pem"), cert: readFileSync(".certs/cert.pem") }, (req, res) => {
  if (req.url?.startsWith("/peerjs")) return signalling(req, res);
  return handle(req, res);
});
// WebRTC signalling (PeerJS) served from the same origin, so LAN demos need no internet.
const signalling = express();
signalling.use("/peerjs", ExpressPeerServer(server, { path: "/" }));

server.listen(
  port,
  "0.0.0.0",
  () => {
    console.log(`\nATHLONIQ (${dev ? "dev" : "production"}) running over HTTPS. Open on your phone:`);
    for (const ip of ips) console.log(`  https://${ip}:${port}/live`);
    console.log("\nThe browser will warn about the certificate (self-signed). Tap Advanced, then Proceed.\n");
  },
);
