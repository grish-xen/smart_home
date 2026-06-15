const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const app = require("./app");
const env = require("./config/env");
const { pool, query } = require("./config/db");
const { startSensorSimulation } = require("./services/sensorSimulation.service");

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.clientUrl,
    credentials: true
  }
});

io.use(async (socket, next) => {
  try {
    const payload = jwt.verify(socket.handshake.auth?.token, env.jwtSecret);
    const users = await query("SELECT id, status FROM users WHERE id = ?", [payload.id]);
    if (!users.length || users[0].status !== "active") return next(new Error("Unauthorized"));
    socket.userId = users[0].id;
    return next();
  } catch (error) {
    return next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.join(`user:${socket.userId}`);
  socket.emit("connected", { message: "Realtime connection established" });
});

server.listen(env.port, async () => {
  await pool.query("SELECT 1");
  console.log(`API is running on http://localhost:${env.port}`);

  if (env.sensorSimulationEnabled) {
    startSensorSimulation(io);
  }
});
