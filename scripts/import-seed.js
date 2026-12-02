const { MongoClient } = require("mongodb");
const { EJSON } = require("bson");
const fs = require("fs");

async function main() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || "leadmanagement";
  if (!uri) {
    throw new Error("Missing MONGODB_URI");
  }

  const file = process.argv[2] || "/tmp/seed-export.json";
  const data = EJSON.parse(fs.readFileSync(file, "utf8"));

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  for (const [name, docs] of Object.entries(data)) {
    if (!docs.length) continue;
    try {
      const res = await db.collection(name).insertMany(docs, { ordered: false });
      console.log(`${name}: inserted ${res.insertedCount}`);
    } catch (err) {
      console.log(`${name}: ${err.message}`);
    }
  }

  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
