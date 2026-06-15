const { Router } = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const { query } = require("../config/db");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const router = Router();

router.use(authenticate, requireRole("admin"));

async function writeAuditLog(adminId, action, entityType, entityId, description) {
  await query(
    `INSERT INTO admin_audit_logs (admin_id, action, entity_type, entity_id, description)
     VALUES (?, ?, ?, ?, ?)`,
    [adminId, action, entityType, entityId || null, description || null]
  );
}

router.get(
  "/stats",
  asyncHandler(async (req, res) => {
    const [users] = await query("SELECT COUNT(*) AS count FROM users");
    const [homes] = await query("SELECT COUNT(*) AS count FROM homes");
    const [rooms] = await query("SELECT COUNT(*) AS count FROM rooms");
    const [sensors] = await query("SELECT COUNT(*) AS count FROM sensors");
    const [devices] = await query("SELECT COUNT(*) AS count FROM devices");
    const [events] = await query("SELECT COUNT(*) AS count FROM events");

    res.json({
      stats: {
        users: users.count,
        homes: homes.count,
        rooms: rooms.count,
        sensors: sensors.count,
        devices: devices.count,
        events: events.count
      }
    });
  })
);

router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const users = await query(
      `SELECT id, first_name, last_name, email, role, status, created_at, updated_at
       FROM users
       ORDER BY created_at DESC`
    );
    res.json({ users });
  })
);

router.patch(
  "/users/:id/status",
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    if (!["active", "blocked"].includes(status)) {
      throw new ApiError(400, "status must be active or blocked");
    }

    if (Number(req.params.id) === req.user.id) {
      throw new ApiError(400, "Admin cannot block own account");
    }

    const result = await query("UPDATE users SET status = ? WHERE id = ?", [status, req.params.id]);
    if (!result.affectedRows) {
      throw new ApiError(404, "User was not found");
    }

    await writeAuditLog(req.user.id, "update_status", "user", req.params.id, `Status changed to ${status}`);
    res.json({ message: "User status was updated" });
  })
);

router.get(
  "/homes",
  asyncHandler(async (req, res) => {
    const homes = await query(
      `SELECT h.id, h.name, h.address, h.created_at,
              u.id AS user_id, u.email AS user_email
       FROM homes h
       JOIN users u ON u.id = h.user_id
       ORDER BY h.created_at DESC`
    );
    res.json({ homes });
  })
);

router.get(
  "/sensor-types",
  asyncHandler(async (req, res) => {
    const sensorTypes = await query("SELECT * FROM sensor_types ORDER BY name");
    res.json({ sensorTypes });
  })
);

router.post(
  "/sensor-types",
  asyncHandler(async (req, res) => {
    const { name, code, unit, minNormalValue, maxNormalValue } = req.body;
    if (!name || !code) {
      throw new ApiError(400, "name and code are required");
    }

    const result = await query(
      `INSERT INTO sensor_types (name, code, unit, min_normal_value, max_normal_value)
       VALUES (?, ?, ?, ?, ?)`,
      [name, code, unit || null, minNormalValue ?? null, maxNormalValue ?? null]
    );
    await writeAuditLog(req.user.id, "create", "sensor_type", result.insertId, name);

    const sensorTypes = await query("SELECT * FROM sensor_types WHERE id = ?", [result.insertId]);
    res.status(201).json({ sensorType: sensorTypes[0] });
  })
);

router.patch(
  "/sensor-types/:id",
  asyncHandler(async (req, res) => {
    const { name, code, unit, minNormalValue, maxNormalValue } = req.body;
    const result = await query(
      `UPDATE sensor_types
       SET name = COALESCE(?, name),
           code = COALESCE(?, code),
           unit = COALESCE(?, unit),
           min_normal_value = COALESCE(?, min_normal_value),
           max_normal_value = COALESCE(?, max_normal_value)
       WHERE id = ?`,
      [name || null, code || null, unit || null, minNormalValue ?? null, maxNormalValue ?? null, req.params.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Sensor type was not found");
    }

    await writeAuditLog(req.user.id, "update", "sensor_type", req.params.id, name || code || "updated");
    const sensorTypes = await query("SELECT * FROM sensor_types WHERE id = ?", [req.params.id]);
    res.json({ sensorType: sensorTypes[0] });
  })
);

router.get(
  "/device-types",
  asyncHandler(async (req, res) => {
    const deviceTypes = await query("SELECT * FROM device_types ORDER BY name");
    res.json({ deviceTypes });
  })
);

router.get(
  "/device-type-requests",
  asyncHandler(async (req, res) => {
    const requests = await query(
      `SELECT r.id, r.name, r.description, r.status, r.admin_comment, r.created_device_type_id,
              r.created_at, r.reviewed_at, u.email AS user_email,
              CONCAT(u.first_name, ' ', u.last_name) AS user_name
       FROM device_type_requests r
       JOIN users u ON u.id = r.user_id
       ORDER BY FIELD(r.status, 'pending', 'approved', 'rejected'), r.created_at DESC`
    );
    res.json({ requests });
  })
);

router.patch(
  "/device-type-requests/:id",
  asyncHandler(async (req, res) => {
    const { status, adminComment, code } = req.body;
    if (!["approved", "rejected"].includes(status)) {
      throw new ApiError(400, "status must be approved or rejected");
    }

    const requests = await query("SELECT * FROM device_type_requests WHERE id = ?", [req.params.id]);
    if (!requests.length) throw new ApiError(404, "Request was not found");
    if (requests[0].status !== "pending") throw new ApiError(409, "Request was already reviewed");

    let createdDeviceTypeId = null;
    if (status === "approved") {
      const normalizedCode = (code || requests[0].name)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9а-яё]+/gi, "_")
        .replace(/^_+|_+$/g, "");
      if (!normalizedCode) throw new ApiError(400, "A valid device type code is required");

      const existing = await query(
        "SELECT id FROM device_types WHERE LOWER(name) = LOWER(?) OR code = ?",
        [requests[0].name, normalizedCode]
      );
      if (existing.length) {
        createdDeviceTypeId = existing[0].id;
      } else {
        const result = await query("INSERT INTO device_types (name, code) VALUES (?, ?)", [
          requests[0].name,
          normalizedCode
        ]);
        createdDeviceTypeId = result.insertId;
      }
    }

    await query(
      `UPDATE device_type_requests
       SET status = ?, admin_comment = ?, created_device_type_id = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [status, adminComment?.trim() || null, createdDeviceTypeId, req.user.id, req.params.id]
    );
    await writeAuditLog(req.user.id, status, "device_type_request", req.params.id, requests[0].name);
    res.json({ message: `Request ${status}` });
  })
);

router.post(
  "/device-types",
  asyncHandler(async (req, res) => {
    const { name, code } = req.body;
    if (!name || !code) {
      throw new ApiError(400, "name and code are required");
    }

    const result = await query("INSERT INTO device_types (name, code) VALUES (?, ?)", [name, code]);
    await writeAuditLog(req.user.id, "create", "device_type", result.insertId, name);

    const deviceTypes = await query("SELECT * FROM device_types WHERE id = ?", [result.insertId]);
    res.status(201).json({ deviceType: deviceTypes[0] });
  })
);

router.patch(
  "/device-types/:id",
  asyncHandler(async (req, res) => {
    const { name, code } = req.body;
    const result = await query(
      "UPDATE device_types SET name = COALESCE(?, name), code = COALESCE(?, code) WHERE id = ?",
      [name || null, code || null, req.params.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Device type was not found");
    }

    await writeAuditLog(req.user.id, "update", "device_type", req.params.id, name || code || "updated");
    const deviceTypes = await query("SELECT * FROM device_types WHERE id = ?", [req.params.id]);
    res.json({ deviceType: deviceTypes[0] });
  })
);

router.delete(
  "/device-types/:id",
  asyncHandler(async (req, res) => {
    const types = await query(
      `SELECT dt.id, dt.name,
              (SELECT COUNT(*) FROM devices d WHERE d.device_type_id = dt.id) AS devices_count
       FROM device_types dt
       WHERE dt.id = ?`,
      [req.params.id]
    );

    if (!types.length) {
      throw new ApiError(404, "Device type was not found");
    }
    if (Number(types[0].devices_count) > 0) {
      throw new ApiError(409, `Device type is used by ${types[0].devices_count} device(s)`);
    }

    await query("DELETE FROM device_types WHERE id = ?", [req.params.id]);
    await writeAuditLog(req.user.id, "delete", "device_type", req.params.id, types[0].name);
    res.status(204).send();
  })
);

router.get(
  "/audit-logs",
  asyncHandler(async (req, res) => {
    const logs = await query(
      `SELECT l.id, l.action, l.entity_type, l.entity_id, l.description, l.created_at,
              u.email AS admin_email
       FROM admin_audit_logs l
       JOIN users u ON u.id = l.admin_id
       ORDER BY l.created_at DESC
       LIMIT 100`
    );
    res.json({ logs });
  })
);

module.exports = router;
