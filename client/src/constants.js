import {
  Activity,
  Bell,
  Cpu,
  Gauge,
  House,
  LayoutDashboard,
  Lightbulb,
  ShieldCheck,
  Thermometer,
  Users,
  Waves
} from "lucide-react";

export const userNav = [
  { id: "dashboard", label: "Обзор", icon: LayoutDashboard },
  { id: "rooms", label: "Комнаты", icon: House },
  { id: "sensors", label: "Датчики", icon: Gauge },
  { id: "devices", label: "Устройства", icon: Lightbulb },
  { id: "events", label: "События", icon: Bell }
];

export const adminNav = [
  { id: "admin-overview", label: "Обзор системы", icon: ShieldCheck },
  { id: "admin-users", label: "Пользователи", icon: Users },
  { id: "admin-catalogs", label: "Справочники", icon: Cpu }
];

export const sensorIcons = {
  temperature: Thermometer,
  humidity: Waves,
  light: Lightbulb,
  motion: Activity,
  smoke: Bell,
  energy: Gauge
};

export const pageTitles = {
  dashboard: ["Обзор дома", "Текущее состояние и ключевые показатели"],
  rooms: ["Комнаты", "Пространства и подключенное оборудование"],
  sensors: ["Датчики", "Показатели, нормы и история измерений"],
  devices: ["Устройства", "Управление оборудованием умного дома"],
  events: ["События", "Уведомления и отклонения от нормы"],
  "admin-overview": ["Обзор системы", "Состояние платформы и общая статистика"],
  "admin-users": ["Пользователи", "Учетные записи и управление доступом"],
  "admin-catalogs": ["Справочники", "Типы датчиков и устройств"]
};
