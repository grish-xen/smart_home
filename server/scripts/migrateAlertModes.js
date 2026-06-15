require("dotenv").config();

const { pool, query } = require("../src/config/db");

async function main() {
  const columns = await query(
    `SELECT COLUMN_NAME
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sensor_types' AND COLUMN_NAME = 'alert_mode'`
  );

  if (!columns.length) {
    await query(
      "ALTER TABLE sensor_types ADD COLUMN alert_mode ENUM('range', 'maximum', 'boolean') NOT NULL DEFAULT 'range' AFTER unit"
    );
  }

  await query("UPDATE sensor_types SET alert_mode = 'boolean', min_normal_value = 0, max_normal_value = 0 WHERE code = 'motion'");
  await query("UPDATE sensor_types SET alert_mode = 'maximum', min_normal_value = NULL WHERE code IN ('smoke', 'energy')");
  console.log("Sensor alert modes migrated");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
