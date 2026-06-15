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
    const { homeId, unreadOnly, type } = req.query;
    const params = [req.user.id];
    let where = "h.user_id = ?";

    if (homeId) {
      where += " AND e.home_id = ?";
      params.push(homeId);
    }

    if (unreadOnly === "true") {
      where += " AND e.is_read = FALSE";
    }
    if (type && ["info", "warning", "critical"].includes(type)) {
      where += " AND e.event_type = ?";
      params.push(type);
    }

    const events = await query(
      `SELECT e.id, e.home_id, e.room_id, e.sensor_id, e.device_id,
              e.event_type, e.title, e.message, e.is_read, e.created_at
       FROM events e
       JOIN homes h ON h.id = e.home_id
       WHERE ${where}
       ORDER BY e.created_at DESC
       LIMIT 500`,
      params
    );

    res.json({ events });
  })
);

router.patch(
  "/read-all",
  asyncHandler(async (req, res) => {
    const { homeId } = req.body;
    if (!homeId) throw new ApiError(400, "homeId is required");
    await query(
      `UPDATE events e
       JOIN homes h ON h.id = e.home_id
       SET e.is_read = TRUE
       WHERE e.home_id = ? AND h.user_id = ?`,
      [homeId, req.user.id]
    );
    res.json({ message: "Events marked as read" });
  })
);

router.patch(
  "/:id/read",
  asyncHandler(async (req, res) => {
    const result = await query(
      `UPDATE events e
       JOIN homes h ON h.id = e.home_id
       SET e.is_read = TRUE
       WHERE e.id = ? AND h.user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      throw new ApiError(404, "Event was not found");
    }

    res.json({ message: "Event marked as read" });
  })
);

module.exports = router;
