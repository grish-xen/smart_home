require("dotenv").config();

const { pool, query } = require("../src/config/db");

async function main() {
  await query(
    `CREATE TABLE IF NOT EXISTS device_type_requests (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      name VARCHAR(100) NOT NULL,
      description TEXT,
      status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
      admin_comment TEXT,
      created_device_type_id INT,
      reviewed_by INT,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      reviewed_at DATETIME,
      CONSTRAINT fk_device_type_requests_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_device_type_requests_type FOREIGN KEY (created_device_type_id) REFERENCES device_types(id) ON DELETE SET NULL,
      CONSTRAINT fk_device_type_requests_admin FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
    )`
  );
  console.log("Device type requests migrated");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => pool.end());
