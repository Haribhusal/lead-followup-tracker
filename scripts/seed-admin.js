const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    image: { type: String },
    provider: { type: String, default: "credentials" },
    passwordHash: { type: String },
    role: { type: String, enum: ["admin", "manager", "member"], default: "member", index: true },
  },
  { timestamps: true },
);

const User = mongoose.models.User || mongoose.model("User", UserSchema);

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGODB_URI in environment variables");
  }

  const email = process.env.ADMIN_EMAIL || "admin@example.com";
  const password = process.env.ADMIN_PASSWORD || "Admin123!";
  const name = process.env.ADMIN_NAME || "Admin";

  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB || "lead-manager" });

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email });

  if (existing) {
    existing.passwordHash = passwordHash;
    existing.role = "admin";
    existing.name = existing.name || name;
    await existing.save();
    console.log(`Updated existing user "${email}" to admin and reset password.`);
  } else {
    await User.create({ name, email, passwordHash, provider: "credentials", role: "admin" });
    console.log(`Created admin user "${email}".`);
  }

  console.log(`Email: ${email}`);
  console.log(`Password: ${password}`);

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
