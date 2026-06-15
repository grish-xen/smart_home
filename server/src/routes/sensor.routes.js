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

function optionalNumber(value, fallback = null) {
  if (value === undefined || value === null || value === "") return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new ApiError(400, "Sensor thresholds must be valid numbers");
  }
  return number;
}

function thresholdsForType(sensorType, minThreshold, maxThreshold) {
  if (sensorType.alert_mode === "boolean") return { min: null, max: null };
  if (sensorType.alert_mode === "maximum") {
    return { min: null, max: optionalNumber(maxThreshold, sensorType.max_normal_value) };
  }
  return {
    min: optionalNumber(minThreshold, sensorType.min_normal_value),
    max: optionalNumber(maxThreshold, sensorType.max_normal_value)
  };
}

router.get(
  "/types",
  asyncHandler(async (req, res) => {
    const types = await query("SELECT * FROM sensor_types ORDER BY name");
    res.json({ sensorTypes: types });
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

    const sensors = await query(
      `SELECT s.id, s.name, s.status, s.min_threshold, s.max_threshold,
              s.current_value, s.last_checked_at, s.created_at,
              st.id AS sensor_type_id, st.name AS type_name, st.code AS type_code, st.unit, st.alert_mode,
              r.id AS room_id, r.name AS room_name,
              h.id AS home_id, h.name AS home_name
       FROM sensors s
       JOIN sensor_types st ON st.id = s.sensor_type_id
       JOIN rooms r ON r.id = s.room_id
       JOIN homes h ON h.id = r.home_id
       WHERE ${where}
       ORDER BY h.name, r.name, s.name`,
      params
    );

    res.json({ sensors });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const { roomId, sensorTypeId, name, minThreshold, maxThreshold } = req.body;
    if (!roomId || !sensorTypeId || !name) {
      throw new ApiError(400, "roomId, sensorTypeId and name are required");
    }

    await assertRoomOwner(roomId, req.user.id);

    const sensorTypes = await query(
      "SELECT alert_mode, min_normal_value, max_normal_value FROM sensor_types WHERE id = ?",
      [sensorTypeId]
    );
    if (!sensorTypes.length) {
      throw new ApiError(404, "Sensor type was not found");
    }

    const thresholds = thresholdsForType(sensorTypes[0], minThreshold, maxThreshold);
    const result = await query(
      `INSERT INTO sensors (room_id, sensor_type_id, name, min_threshold, max_threshold)
       VALUES (?, ?, ?, ?, ?)`,
      [roomId, sensorTypeId, name, thresholds.min, thresholds.max]
    );

    const sensors = await query("SELECT * FROM sensors WHERE id = ?", [result.insertId]);
    res.status(201).json({ sensor: sensors[0] });
  })
);

router.get(
  "/:id/readings",
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const readings = await query(
      `SELECT sr.id, sr.reading_value, sr.measured_at
       FROM sensor_readings sr
       JOIN sensors s ON s.id = sr.sensor_id
       JOIN rooms r ON r.id = s.room_id
       JOIN homes h ON h.id = r.home_id
       WHERE sr.sensor_id = ? AND h.user_id = ?
       ORDER BY sr.measured_at DESC
       LIMIT ${limit}`,
      [req.params.id, req.user.id]
    );

    res.json({ readings: readings.reverse() });
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { name, status, minThreshold, maxThreshold, roomId, sensorTypeId } = req.body;
    if (roomId) await assertRoomOwner(roomId, req.user.id);
    const result = await query(
      `UPDATE sensors s
       JOIN rooms r ON r.id = s.room_id
       JOIN homes h ON h.id = r.home_id
       SET s.name = COALESCE(?, s.name),
           s.status = COALESCE(?, s.status),
           s.min_threshold = COALESCE(?, s.min_threshold),
           s.max_threshold = COALESCE(?, s.max_threshold),
           s.room_id = COALESCE(?, s.room_id),
           s.sensor_type_id = COALESCE(?, s.sensor_type_id)
       WHERE s.id = ? AND h.user_id = ?`,
      [name || null, status || null, minThreshold ?? null, maxThreshold ?? null, roomId || null, sensorTypeId || null, req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Sensor was not found");
    }

    const sensors = await query("SELECT * FROM sensors WHERE id = ?", [req.params.id]);
    res.json({ sensor: sensors[0] });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const result = await query(
      `DELETE s FROM sensors s
       JOIN rooms r ON r.id = s.room_id
       JOIN homes h ON h.id = r.home_id
       WHERE s.id = ? AND h.user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Sensor was not found");
    }

    res.status(204).send();
  })
);

module.exports = router;

