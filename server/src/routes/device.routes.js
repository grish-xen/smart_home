const { Router } = require("express");
const { authenticate } = require("../middleware/auth");
const { query } = require("../config/db");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const router = Router();

router.use(authenticate);

async function assertRoomOwner(roomId, userId) {
  const rooms = await query(
    `SELECT r.id
     FROM rooms r
     JOIN homes h ON h.id = r.home_id
     WHERE r.id = ? AND h.user_id = ?`,
    [roomId, userId]
  );

  if (!rooms.length) {
    throw new ApiError(404, "Room was not found");
  }
}

router.get(
  "/types",
  asyncHandler(async (req, res) => {
    const types = await query("SELECT * FROM device_types ORDER BY name");
    res.json({ deviceTypes: types });
  })
);

router.get(
  "/type-requests",
  asyncHandler(async (req, res) => {
    const requests = await query(
      `SELECT id, name, description, status, admin_comment, created_device_type_id, created_at, reviewed_at
       FROM device_type_requests
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ requests });
  })
);

router.post(
  "/type-requests",
  asyncHandler(async (req, res) => {
    const { name, description } = req.body;
    if (!name || name.trim().length < 2) {
      throw new ApiError(400, "name must contain at least 2 characters");
    }

    const existingTypes = await query("SELECT id FROM device_types WHERE LOWER(name) = LOWER(?)", [name.trim()]);
    if (existingTypes.length) {
      throw new ApiError(409, "This device type already exists");
    }

    const pending = await query(
      "SELECT id FROM device_type_requests WHERE user_id = ? AND LOWER(name) = LOWER(?) AND status = 'pending'",
      [req.user.id, name.trim()]
    );
    if (pending.length) {
      throw new ApiError(409, "You already have a pending request for this device type");
    }

    const result = await query(
      "INSERT INTO device_type_requests (user_id, name, description) VALUES (?, ?, ?)",
      [req.user.id, name.trim(), description?.trim() || null]
    );
    const requests = await query("SELECT * FROM device_type_requests WHERE id = ?", [result.insertId]);
    res.status(201).json({ request: requests[0] });
  })
);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { homeId, roomId } = req.query;
    const params = [req.user.id];
    let where = "h.user_id = ?";

    if (homeId) {
      where += " AND h.id = ?";
      params.push(homeId);
    }

    if (roomId) {
      where += " AND r.id = ?";
      params.push(roomId);
    }

    const devices = await query(
      `SELECT d.id, d.name, d.status, d.is_online, d.created_at,
              dt.id AS device_type_id, dt.name AS type_name, dt.code AS type_code,
              r.id AS room_id, r.name AS room_name,
              h.id AS home_id, h.name AS home_name
       FROM devices d
       JOIN device_types dt ON dt.id = d.device_type_id
       JOIN rooms r ON r.id = d.room_id
       JOIN homes h ON h.id = r.home_id
       WHERE ${where}
       ORDER BY h.name, r.name, d.name`,
      params
    );

    res.json({ devices });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { roomId, deviceTypeId, name, status } = req.body;
    if (!roomId || !deviceTypeId || !name) {
      throw new ApiError(400, "roomId, deviceTypeId and name are required");
    }

    await assertRoomOwner(roomId, req.user.id);

    const result = await query(
      "INSERT INTO devices (room_id, device_type_id, name, status) VALUES (?, ?, ?, ?)",
      [roomId, deviceTypeId, name, status || "off"]
    );

    const devices = await query("SELECT * FROM devices WHERE id = ?", [result.insertId]);
    res.status(201).json({ device: devices[0] });
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { name, status, isOnline, roomId, deviceTypeId } = req.body;
    if (roomId) await assertRoomOwner(roomId, req.user.id);
    const result = await query(
      `UPDATE devices d
       JOIN rooms r ON r.id = d.room_id
       JOIN homes h ON h.id = r.home_id
       SET d.name = COALESCE(?, d.name),
           d.status = COALESCE(?, d.status),
           d.is_online = COALESCE(?, d.is_online),
           d.room_id = COALESCE(?, d.room_id),
           d.device_type_id = COALESCE(?, d.device_type_id)
       WHERE d.id = ? AND h.user_id = ?`,
      [name || null, status || null, isOnline ?? null, roomId || null, deviceTypeId || null, req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Device was not found");
    }

    const devices = await query("SELECT * FROM devices WHERE id = ?", [req.params.id]);
    res.json({ device: devices[0] });
  })
);

router.patch(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    if (!["on", "off", "error"].includes(status)) {
      throw new ApiError(400, "status must be on, off or error");
    }

    const devices = await query(
      `SELECT d.id, d.status
       FROM devices d
       JOIN rooms r ON r.id = d.room_id
       JOIN homes h ON h.id = r.home_id
       WHERE d.id = ? AND h.user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (!devices.length) {
      throw new ApiError(404, "Device was not found");
    }

    await query("UPDATE devices SET status = ? WHERE id = ?", [status, req.params.id]);
    await query(
      "INSERT INTO device_actions (device_id, user_id, previous_status, new_status) VALUES (?, ?, ?, ?)",
      [req.params.id, req.user.id, devices[0].status, status]
    );

    const updated = await query("SELECT * FROM devices WHERE id = ?", [req.params.id]);
    res.json({ device: updated[0] });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await query(
      `DELETE d FROM devices d
       JOIN rooms r ON r.id = d.room_id
       JOIN homes h ON h.id = r.home_id
       WHERE d.id = ? AND h.user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Device was not found");
    }

    res.status(204).send();
  })
);

module.exports = router;
