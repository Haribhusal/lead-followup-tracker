const { MongoClient } = require("mongodb");
const { EJSON } = require("bson");
const fs = require("fs");

const COLLECTIONS = ["leads", "sources", "followups", "notes", "coldemails", "aioutreachsettings"];

async function main() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018";
  const dbName = process.env.MONGODB_DB || "lead-manager";
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  const out = {};
  for (const name of COLLECTIONS) {
    const docs = await db.collection(name).find({}).toArray();
    out[name] = docs;
    console.log(`${name}: ${docs.length} docs`);
  }

  fs.writeFileSync(process.argv[2] || "/tmp/seed-export.json", EJSON.stringify(out));
  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
