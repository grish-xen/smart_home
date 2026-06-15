const cors = require("cors");
const express = require("express");
const morgan = require("morgan");
const errorHandler = require("./middleware/errorHandler");
const env = require("./config/env");

const authRoutes = require("./routes/auth.routes");
const homeRoutes = require("./routes/home.routes");
const roomRoutes = require("./routes/room.routes");
const sensorRoutes = require("./routes/sensor.routes");
const deviceRoutes = require("./routes/device.routes");
const eventRoutes = require("./routes/event.routes");
const adminRoutes = require("./routes/admin.routes");

const app = express();

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json());
app.use(morgan("dev"));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "smart-home-monitoring-api" });
});

app.use("/api/auth", authRoutes);
app.use("/api/homes", homeRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/sensors", sensorRoutes);
app.use("/api/devices", deviceRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/admin", adminRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use(errorHandler);

module.exports = app;
