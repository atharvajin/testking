import "server-only";
import { createHmac, randomBytes } from "node:crypto";
const rateSalt = process.env.SECURITY_IP_SALT || randomBytes(32).toString("hex");
export function heatmapNetwork(headers: Headers) {
  const address = (headers.get("x-forwarded-for") || headers.get("x-real-ip") || "unknown").split(",")[0].trim();
  return createHmac("sha256", rateSalt).update(`${new Date().toISOString().slice(0, 10)}:${address}`).digest("hex");
}
