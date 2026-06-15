require("dotenv").config();

const env = {
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  db: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "smart_home_monitoring",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  },
  jwtSecret: process.env.JWT_SECRET || "change_this_secret_for_coursework",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  sensorSimulationEnabled: process.env.SENSOR_SIMULATION_ENABLED !== "false",
  sensorSimulationIntervalMs: Number(process.env.SENSOR_SIMULATION_INTERVAL_MS) || 5000
};

module.exports = env;
