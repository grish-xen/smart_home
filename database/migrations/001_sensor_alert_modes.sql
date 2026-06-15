USE smart_home_monitoring;

ALTER TABLE sensor_types
  ADD COLUMN alert_mode ENUM('range', 'maximum', 'boolean') NOT NULL DEFAULT 'range'
  AFTER unit;

UPDATE sensor_types SET alert_mode = 'boolean', min_normal_value = 0, max_normal_value = 0 WHERE code = 'motion';
UPDATE sensor_types SET alert_mode = 'maximum', min_normal_value = NULL WHERE code IN ('smoke', 'energy');
