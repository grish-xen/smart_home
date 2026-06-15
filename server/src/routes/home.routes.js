const { Router } = require("express");
const { authenticate } = require("../middleware/auth");
const { query } = require("../config/db");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const router = Router();

router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const homes = await query(
      "SELECT id, name, address, created_at, updated_at FROM homes WHERE user_id = ? ORDER BY created_at DESC",
      [req.user.id]
    );
    res.json({ homes });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { name, address } = req.body;
    if (!name) {
      throw new ApiError(400, "name is required");
    }

    const result = await query(
      "INSERT INTO homes (user_id, name, address) VALUES (?, ?, ?)",
      [req.user.id, name, address || null]
    );

    const homes = await query("SELECT * FROM homes WHERE id = ?", [result.insertId]);
    res.status(201).json({ home: homes[0] });
  })
);

router.get(
  "/:id/dashboard",
  asyncHandler(async (req, res) => {
    const homeId = Number(req.params.id);
    const homes = await query("SELECT id, name, address FROM homes WHERE id = ? AND user_id = ?", [
      homeId,
      req.user.id
    ]);

    if (!homes.length) {
      throw new ApiError(404, "Home was not found");
    }

    const sensors = await query(
      `SELECT s.id, s.name, s.status, s.current_value, s.last_checked_at,
              s.min_threshold, s.max_threshold,
              st.name AS type_name, st.code AS type_code, st.unit, st.alert_mode,
              r.id AS room_id, r.name AS room_name
       FROM sensors s
       JOIN sensor_types st ON st.id = s.sensor_type_id
       JOIN rooms r ON r.id = s.room_id
       WHERE r.home_id = ?
       ORDER BY r.name, s.name`,
      [homeId]
    );

    const devices = await query(
      `SELECT d.id, d.name, d.status, d.is_online,
              dt.name AS type_name, dt.code AS type_code,
              r.id AS room_id, r.name AS room_name
       FROM devices d
       JOIN device_types dt ON dt.id = d.device_type_id
       JOIN rooms r ON r.id = d.room_id
       WHERE r.home_id = ?
       ORDER BY r.name, d.name`,
      [homeId]
    );

    const events = await query(
      `SELECT id, event_type, title, message, is_read, created_at
       FROM events
       WHERE home_id = ?
       ORDER BY created_at DESC
       LIMIT 10`,
      [homeId]
    );

    res.json({ home: homes[0], sensors, devices, events });
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { name, address } = req.body;
    const result = await query(
      "UPDATE homes SET name = COALESCE(?, name), address = COALESCE(?, address) WHERE id = ? AND user_id = ?",
      [name || null, address ?? null, req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Home was not found");
    }

    const homes = await query("SELECT * FROM homes WHERE id = ?", [req.params.id]);
    res.json({ home: homes[0] });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await query("DELETE FROM homes WHERE id = ? AND user_id = ?", [
      req.params.id,
      req.user.id
    ]);

    if (!result.affectedRows) {
      throw new ApiError(404, "Home was not found");
    }

    res.status(204).send();
  })
);

module.exports = router;

