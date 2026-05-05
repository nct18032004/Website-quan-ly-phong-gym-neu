/**
 * Nạp `.env` của backend — ưu tiên đường dẫn từ vị trí file (tsx: src/config → backend/.env),
 * sau đó fallback cwd (backend/ hoặc monorepo root).
 */
import fs from "fs";
import path from "path";
import { config } from "dotenv";

const fromSourceTree = path.resolve(__dirname, "../../.env");
const candidates = [
  fromSourceTree,
  path.join(process.cwd(), ".env"),
  path.join(process.cwd(), "backend", ".env"),
];

for (const p of candidates) {
  if (fs.existsSync(p)) {
    config({ path: p });
    break;
  }
}
