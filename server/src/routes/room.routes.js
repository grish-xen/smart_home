const { Router } = require("express");
const { authenticate } = require("../middleware/auth");
const { query } = require("../config/db");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const router = Router();

router.use(authenticate);

async function assertHomeOwner(homeId, userId) {
  const homes = await query("SELECT id FROM homes WHERE id = ? AND user_id = ?", [homeId, userId]);
  if (!homes.length) {
    throw new ApiError(404, "Home was not found");
  }
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const { homeId } = req.query;
    if (!homeId) {
      throw new ApiError(400, "homeId query parameter is required");
    }

    await assertHomeOwner(homeId, req.user.id);
    const rooms = await query("SELECT * FROM rooms WHERE home_id = ? ORDER BY name", [homeId]);
    res.json({ rooms });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { homeId, name, floorNumber } = req.body;
    if (!homeId || !name) {
      throw new ApiError(400, "homeId and name are required");
    }

    await assertHomeOwner(homeId, req.user.id);
    const result = await query(
      "INSERT INTO rooms (home_id, name, floor_number) VALUES (?, ?, ?)",
      [homeId, name, floorNumber || 1]
    );
    const rooms = await query("SELECT * FROM rooms WHERE id = ?", [result.insertId]);
    res.status(201).json({ room: rooms[0] });
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { name, floorNumber } = req.body;
    const result = await query(
      `UPDATE rooms r
       JOIN homes h ON h.id = r.home_id
       SET r.name = COALESCE(?, r.name),
           r.floor_number = COALESCE(?, r.floor_number)
      WHERE r.id = ? AND h.user_id = ?`,
      [name || null, floorNumber ?? null, req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Room was not found");
    }

    const rooms = await query("SELECT * FROM rooms WHERE id = ?", [req.params.id]);
    res.json({ room: rooms[0] });
  })
);

router.get(
  "/:id/impact",
  asyncHandler(async (req, res) => {
    const rooms = await query(
      `SELECT r.id,
              (SELECT COUNT(*) FROM sensors s WHERE s.room_id = r.id) AS sensors_count,
              (SELECT COUNT(*) FROM devices d WHERE d.room_id = r.id) AS devices_count,
              (SELECT COUNT(*) FROM sensor_readings sr JOIN sensors s ON s.id = sr.sensor_id WHERE s.room_id = r.id) AS readings_count
       FROM rooms r
       JOIN homes h ON h.id = r.home_id
       WHERE r.id = ? AND h.user_id = ?`,
      [req.params.id, req.user.id]
    );
    if (!rooms.length) throw new ApiError(404, "Room was not found");
    res.json({ impact: rooms[0] });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await query(
      `DELETE r FROM rooms r
       JOIN homes h ON h.id = r.home_id
       WHERE r.id = ? AND h.user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Room was not found");
    }

    res.status(204).send();
  })
);

module.exports = router;
