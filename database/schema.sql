DROP DATABASE IF EXISTS smart_home_monitoring;
CREATE DATABASE smart_home_monitoring
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_home_monitoring;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  status ENUM('active', 'blocked') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE homes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  address VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_homes_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
);

CREATE TABLE rooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  home_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  floor_number INT DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rooms_home
    FOREIGN KEY (home_id) REFERENCES homes(id)
    ON DELETE CASCADE
);

CREATE TABLE sensor_types (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  code VARCHAR(50) NOT NULL UNIQUE,
  unit VARCHAR(30),
  alert_mode ENUM('range', 'maximum', 'boolean') NOT NULL DEFAULT 'range',
  min_normal_value DECIMAL(10,2),
  max_normal_value DECIMAL(10,2),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE device_types (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  code VARCHAR(50) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sensors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  room_id INT NOT NULL,
  sensor_type_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  status ENUM('active', 'inactive', 'error') NOT NULL DEFAULT 'active',
  min_threshold DECIMAL(10,2),
  max_threshold DECIMAL(10,2),
  current_value DECIMAL(10,2),
  last_checked_at DATETIME,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sensors_room
    FOREIGN KEY (room_id) REFERENCES rooms(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_sensors_type
    FOREIGN KEY (sensor_type_id) REFERENCES sensor_types(id)
    ON DELETE RESTRICT
);

CREATE TABLE devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  room_id INT NOT NULL,
  device_type_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  status ENUM('on', 'off', 'error') NOT NULL DEFAULT 'off',
  is_online BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_devices_room
    FOREIGN KEY (room_id) REFERENCES rooms(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_devices_type
    FOREIGN KEY (device_type_id) REFERENCES device_types(id)
    ON DELETE RESTRICT
);

CREATE TABLE sensor_readings (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  sensor_id INT NOT NULL,
  reading_value DECIMAL(10,2) NOT NULL,
  measured_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sensor_readings_sensor
    FOREIGN KEY (sensor_id) REFERENCES sensors(id)
    ON DELETE CASCADE,
  INDEX idx_sensor_readings_sensor_time (sensor_id, measured_at)
);

CREATE TABLE events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  home_id INT NOT NULL,
  room_id INT,
  sensor_id INT,
  device_id INT,
  event_type ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'info',
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_events_home
    FOREIGN KEY (home_id) REFERENCES homes(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_events_room
    FOREIGN KEY (room_id) REFERENCES rooms(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_events_sensor
    FOREIGN KEY (sensor_id) REFERENCES sensors(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_events_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE SET NULL,
  INDEX idx_events_home_created (home_id, created_at)
);

CREATE TABLE device_actions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  user_id INT NOT NULL,
  previous_status ENUM('on', 'off', 'error'),
  new_status ENUM('on', 'off', 'error') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_device_actions_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_device_actions_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
);

CREATE TABLE admin_audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id BIGINT,
  description TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_audit_logs_admin
    FOREIGN KEY (admin_id) REFERENCES users(id)
    ON DELETE CASCADE
);

CREATE TABLE device_type_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  admin_comment TEXT,
  created_device_type_id INT,
  reviewed_by INT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at DATETIME,
  CONSTRAINT fk_device_type_requests_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_device_type_requests_type
    FOREIGN KEY (created_device_type_id) REFERENCES device_types(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_device_type_requests_admin
    FOREIGN KEY (reviewed_by) REFERENCES users(id)
    ON DELETE SET NULL
);

INSERT INTO sensor_types (name, code, unit, alert_mode, min_normal_value, max_normal_value) VALUES
  ('Температура', 'temperature', '°C', 'range', 18.00, 26.00),
  ('Влажность', 'humidity', '%', 'range', 30.00, 60.00),
  ('Освещенность', 'light', 'lux', 'range', 100.00, 700.00),
  ('Движение', 'motion', NULL, 'boolean', 0.00, 0.00),
  ('Дым', 'smoke', 'ppm', 'maximum', NULL, 50.00),
  ('Энергопотребление', 'energy', 'kWh', 'maximum', NULL, 5.00);

INSERT INTO device_types (name, code) VALUES
  ('Лампа', 'lamp'),
  ('Кондиционер', 'conditioner'),
  ('Отопление', 'heating'),
  ('Умный замок', 'smart_lock'),
  ('Сигнализация', 'alarm'),
  ('Розетка', 'socket');

INSERT INTO users (first_name, last_name, email, password_hash, role, status) VALUES
  ('Admin', 'System', 'admin@smarthome.local', '$2b$10$example_admin_hash_replace_later', 'admin', 'active'),
  ('Demo', 'User', 'user@smarthome.local', '$2b$10$example_user_hash_replace_later', 'user', 'active');

INSERT INTO homes (user_id, name, address) VALUES
  (2, 'Квартира Demo User', 'Тестовый адрес');

INSERT INTO rooms (home_id, name, floor_number) VALUES
  (1, 'Гостиная', 1),
  (1, 'Спальня', 1),
  (1, 'Кухня', 1),
  (1, 'Коридор', 1);

INSERT INTO sensors (room_id, sensor_type_id, name, min_threshold, max_threshold, current_value, last_checked_at) VALUES
  (1, 1, 'Температура в гостиной', 18.00, 26.00, 22.40, NOW()),
  (1, 2, 'Влажность в гостиной', 30.00, 60.00, 44.00, NOW()),
  (2, 1, 'Температура в спальне', 18.00, 26.00, 21.30, NOW()),
  (3, 6, 'Энергопотребление кухни', 0.00, 5.00, 1.80, NOW()),
  (4, 4, 'Датчик движения в коридоре', 0.00, 1.00, 0.00, NOW());

INSERT INTO devices (room_id, device_type_id, name, status, is_online) VALUES
  (1, 1, 'Лампа в гостиной', 'on', TRUE),
  (1, 2, 'Кондиционер в гостиной', 'off', TRUE),
  (2, 3, 'Отопление в спальне', 'off', TRUE),
  (4, 5, 'Сигнализация', 'on', TRUE);

INSERT INTO sensor_readings (sensor_id, reading_value, measured_at) VALUES
  (1, 22.10, DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
  (1, 22.40, NOW()),
  (2, 43.00, DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
  (2, 44.00, NOW()),
  (3, 21.00, DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
  (3, 21.30, NOW()),
  (4, 1.60, DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
  (4, 1.80, NOW()),
  (5, 0.00, NOW());

INSERT INTO events (home_id, room_id, sensor_id, event_type, title, message) VALUES
  (1, 1, 1, 'info', 'Показатель температуры обновлен', 'Температура в гостиной находится в пределах нормы.'),
  (1, 4, 5, 'info', 'Движение не обнаружено', 'Датчик движения в коридоре не фиксирует активность.');
