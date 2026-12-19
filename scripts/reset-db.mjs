// Deletes the local SQLite database. The app re-creates and re-seeds it on the next start.
import fs from "node:fs";
import path from "node:path";

const dataDir = path.join(process.cwd(), "data");
const files = ["civicpulse.db", "civicpulse.db-shm", "civicpulse.db-wal"];
let removed = 0;

for (const name of files) {
  const target = path.join(dataDir, name);
  if (fs.existsSync(target)) {
    fs.rmSync(target);
    removed += 1;
  }
}

console.log(
  removed > 0
    ? `Removed ${removed} database file(s). Start the app to seed a fresh demo dataset.`
    : "No database files found. Start the app to seed a fresh demo dataset.",
);
