const env = require("../config/env");
const { query } = require("../config/db");

const simulationByType = {
  temperature: { min: 14, max: 33, step: 0.35 },
  humidity: { min: 20, max: 80, step: 1.2 },
  light: { min: 0, max: 900, step: 35 },
  motion: { min: 0, max: 1, booleanChance: 0.08 },
  smoke: { min: 0, max: 100, step: 1.8 },
  energy: { min: 0.1, max: 8, step: 0.2 }
};

const alertStates = new Map();

function nextValue(typeCode, currentValue) {
  const config = simulationByType[typeCode] || { min: 0, max: 100, step: 2 };
  if (config.booleanChance) return Math.random() < config.booleanChance ? 1 : 0;
  const current = Number(currentValue ?? (config.min + config.max) / 2);
  const change = (Math.random() * 2 - 1) * config.step;
  return Number(Math.min(config.max, Math.max(config.min, current + change)).toFixed(2));
}

function getAlertState(alertMode, value, minThreshold, maxThreshold) {
  if (alertMode === "boolean") return Number(value) === 1 ? "warning" : null;
  if (alertMode === "maximum") {
    return maxThreshold !== null && Number(value) > Number(maxThreshold) ? "critical" : null;
  }
  if (minThreshold !== null && Number(value) < Number(minThreshold)) return "warning";
  if (maxThreshold !== null && Number(value) > Number(maxThreshold)) return "critical";
  return null;
}

async function createSensorEvent(sensor, value, eventType) {
  const isAbove = sensor.max_threshold !== null && Number(value) > Number(sensor.max_threshold);
  const message = sensor.type_code === "motion"
    ? `${sensor.name}: обнаружено движение.`
    : `${sensor.name}: значение ${value} ${sensor.unit || ""} ${isAbove ? "выше" : "ниже"} допустимого.`;

  await query(
    `INSERT INTO events (home_id, room_id, sensor_id, event_type, title, message)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [sensor.home_id, sensor.room_id, sensor.id, eventType, "Показатель датчика вне нормы", message]
  );
}

async function simulateSensors(io) {
  const sensors = await query(
    `SELECT s.id, s.name, s.room_id, s.min_threshold, s.max_threshold, s.current_value,
            st.code AS type_code, st.unit, st.alert_mode, h.id AS home_id, h.user_id
     FROM sensors s
     JOIN sensor_types st ON st.id = s.sensor_type_id
     JOIN rooms r ON r.id = s.room_id
     JOIN homes h ON h.id = r.home_id
     WHERE s.status = 'active'`
  );

  for (const sensor of sensors) {
    const value = nextValue(sensor.type_code, sensor.current_value);
    await query("UPDATE sensors SET current_value = ?, last_checked_at = NOW() WHERE id = ?", [value, sensor.id]);
    await query("INSERT INTO sensor_readings (sensor_id, reading_value) VALUES (?, ?)", [sensor.id, value]);

    const eventType = getAlertState(sensor.alert_mode, value, sensor.min_threshold, sensor.max_threshold);
    const previousEventType = alertStates.get(sensor.id) || null;
    let eventCreated = false;
    if (eventType && eventType !== previousEventType) {
      await createSensorEvent(sensor, value, eventType);
      eventCreated = true;
    }
    alertStates.set(sensor.id, eventType);

    io.to(`user:${sensor.user_id}`).emit("sensor:update", {
      id: sensor.id,
      name: sensor.name,
      roomId: sensor.room_id,
      homeId: sensor.home_id,
      typeCode: sensor.type_code,
      value,
      unit: sensor.unit,
      eventType,
      eventCreated,
      measuredAt: new Date().toISOString()
    });
  }
}

function startSensorSimulation(io) {
  console.log(`Sensor simulation is enabled: every ${env.sensorSimulationIntervalMs} ms`);
  setInterval(() => {
    simulateSensors(io).catch((error) => console.error("Sensor simulation error:", error.message));
  }, env.sensorSimulationIntervalMs);
}

module.exports = { startSensorSimulation };
