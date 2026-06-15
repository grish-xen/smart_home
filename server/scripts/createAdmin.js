require("dotenv").config();

const bcrypt = require("bcryptjs");
const { pool, query } = require("../src/config/db");

async function main() {
  const email = process.env.ADMIN_EMAIL || "admin@smarthome.local";
  const password = process.env.ADMIN_PASSWORD || "admin12345";
  const firstName = process.env.ADMIN_FIRST_NAME || "Admin";
  const lastName = process.env.ADMIN_LAST_NAME || "System";

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await query("SELECT id FROM users WHERE email = ?", [email]);

  if (existing.length) {
    await query(
      `UPDATE users
       SET first_name = ?, last_name = ?, password_hash = ?, role = 'admin', status = 'active'
       WHERE email = ?`,
      [firstName, lastName, passwordHash, email]
    );
    console.log(`Admin user updated: ${email}`);
  } else {
    await query(
      `INSERT INTO users (first_name, last_name, email, password_hash, role, status)
       VALUES (?, ?, ?, ?, 'admin', 'active')`,
      [firstName, lastName, email, passwordHash]
    );
    console.log(`Admin user created: ${email}`);
  }

  console.log(`Admin password: ${password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
