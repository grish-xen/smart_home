import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  AlertTriangle,
  Bell,
  Building2,
  ChevronDown,
  CircleUserRound,
  DoorOpen,
  Gauge,
  House,
  Lightbulb,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Users,
  X
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { api, getToken, setToken, socketUrl } from "./api";
import { adminNav, pageTitles, sensorIcons, userNav } from "./constants";

const socket = io(socketUrl, { autoConnect: false });

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(getToken()));
  const [theme, setTheme] = useState(() => localStorage.getItem("haven-theme") || "light");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("haven-theme", theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => current === "light" ? "dark" : "light");
  }

  useEffect(() => {
    if (!getToken()) return;
    api("/auth/me")
      .then(({ user }) => setUser(user))
      .catch(() => setToken(null))
      .finally(() => setAuthLoading(false));
  }, []);

  if (authLoading) return <FullLoader />;
  if (!user) return <AuthScreen onAuth={setUser} theme={theme} onToggleTheme={toggleTheme} />;

  return <Workspace user={user} theme={theme} onToggleTheme={toggleTheme} onLogout={() => { setToken(null); setUser(null); }} />;
}

function AuthScreen({ onAuth, theme, onToggleTheme }) {
  const [mode, setMode] = useState("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "" });

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await api(`/auth/${mode}`, { method: "POST", body: JSON.stringify(form) });
      setToken(data.token);
      onAuth(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-visual">
        <div className="brand brand-light"><BrandMark /> Haven</div>
        <div className="auth-visual-content">
          <div className="live-pill"><Radio size={15} /> Система на связи</div>
          <h1>Дом, который<br />держит вас в курсе.</h1>
          <p>Показатели, устройства и важные события в едином спокойном пространстве.</p>
          <div className="auth-signal">
            <span>22.6 °C</span><span>44%</span><span>Все в норме</span>
          </div>
        </div>
      </section>
      <section className="auth-panel">
        <button className="theme-toggle auth-theme-toggle" title="Переключить тему" onClick={onToggleTheme}>{theme === "light" ? <Moon size={17} /> : <Sun size={17} />}</button>
        <form className="auth-form" onSubmit={submit}>
          <div className="mobile-brand brand"><BrandMark /> Haven</div>
          <div>
            <p className="eyebrow">{mode === "login" ? "Добро пожаловать" : "Новый аккаунт"}</p>
            <h2>{mode === "login" ? "Войти в систему" : "Создать аккаунт"}</h2>
          </div>
          {mode === "register" && (
            <div className="form-grid two">
              <Field label="Имя" value={form.firstName} onChange={(v) => setForm({ ...form, firstName: v })} />
              <Field label="Фамилия" value={form.lastName} onChange={(v) => setForm({ ...form, lastName: v })} />
            </div>
          )}
          <Field label="Электронная почта" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <Field label="Пароль" type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} />
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button wide" disabled={loading}>{loading ? "Подождите..." : mode === "login" ? "Войти" : "Зарегистрироваться"}</button>
          <button type="button" className="text-button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
            {mode === "login" ? "Нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти"}
          </button>
        </form>
      </section>
    </main>
  );
}

function Workspace({ user, theme, onToggleTheme, onLogout }) {
  const isAdmin = user.role === "admin";
  const [page, setPage] = useState(isAdmin ? "admin-overview" : "dashboard");
  const [mobileNav, setMobileNav] = useState(false);
  const [homes, setHomes] = useState([]);
  const [activeHomeId, setActiveHomeId] = useState(null);
  const [data, setData] = useState({ rooms: [], sensors: [], devices: [], events: [], sensorTypes: [], deviceTypes: [] });
  const [adminData, setAdminData] = useState({ stats: {}, users: [], sensorTypes: [], deviceTypes: [], deviceTypeRequests: [] });
  const [modal, setModal] = useState(null);
  const [editItem, setEditItem] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const nav = isAdmin ? adminNav : userNav;
  const activeHome = homes.find((home) => home.id === activeHomeId);

  async function loadUserData(homeId = activeHomeId) {
    const homeResponse = await api("/homes");
    setHomes(homeResponse.homes);
    const selectedId = homeId || homeResponse.homes[0]?.id;
    setActiveHomeId(selectedId || null);
    if (!selectedId) {
      setData({ rooms: [], sensors: [], devices: [], events: [], sensorTypes: [], deviceTypes: [] });
      return;
    }
    const [rooms, dashboard, events, sensorTypes, deviceTypes] = await Promise.all([
      api(`/rooms?homeId=${selectedId}`),
      api(`/homes/${selectedId}/dashboard`),
      api(`/events?homeId=${selectedId}`),
      api("/sensors/types"),
      api("/devices/types")
    ]);
    setData({
      rooms: rooms.rooms,
      sensors: dashboard.sensors,
      devices: dashboard.devices,
      events: events.events,
      sensorTypes: sensorTypes.sensorTypes,
      deviceTypes: deviceTypes.deviceTypes
    });
  }

  async function loadAdminData() {
    const [stats, users, sensorTypes, deviceTypes, deviceTypeRequests] = await Promise.all([
      api("/admin/stats"), api("/admin/users"), api("/admin/sensor-types"), api("/admin/device-types"), api("/admin/device-type-requests")
    ]);
    setAdminData({ stats: stats.stats, users: users.users, sensorTypes: sensorTypes.sensorTypes, deviceTypes: deviceTypes.deviceTypes, deviceTypeRequests: deviceTypeRequests.requests });
  }

  useEffect(() => {
    (isAdmin ? loadAdminData() : loadUserData()).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (isAdmin) return;
    socket.auth = { token: getToken() };
    socket.connect();
    return () => socket.disconnect();
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) return;
    const handler = (update) => {
      if (update.homeId !== activeHomeId) return;
      setData((current) => ({
        ...current,
        sensors: current.sensors.map((sensor) =>
          sensor.id === update.id ? { ...sensor, current_value: update.value, last_checked_at: update.measuredAt } : sensor
        )
      }));
      if (update.eventCreated) {
        const toast = {
          id: `${update.id}-${Date.now()}`,
          title: "Показатель вне нормы",
          message: `${update.name}: ${update.value} ${update.unit || ""}`,
          type: update.eventType
        };
        setToasts((current) => [toast, ...current].slice(0, 3));
        setTimeout(() => setToasts((current) => current.filter((item) => item.id !== toast.id)), 7000);
        loadUserData(activeHomeId);
      }
    };
    socket.on("sensor:update", handler);
    return () => socket.off("sensor:update", handler);
  }, [activeHomeId, isAdmin]);

  async function refresh() {
    await (isAdmin ? loadAdminData() : loadUserData());
  }

  function openCreate(type) {
    setEditItem(null);
    setModal(type);
  }

  function openEdit(type, item) {
    setEditItem(item);
    setModal(type);
  }

  async function removeEntity(type, item) {
    const names = { home: "дом", room: "комнату", sensor: "датчик", device: "устройство" };
    let details = "";
    if (type === "room") {
      const { impact } = await api(`/rooms/${item.id}/impact`);
      details = `\n\nБудут также удалены: ${impact.sensors_count} датчиков, ${impact.devices_count} устройств и ${impact.readings_count} записей истории.`;
    }
    if (!window.confirm(`Удалить ${names[type]} «${item.name}»? Это действие нельзя отменить.${details}`)) return false;
    await api(`/${type === "home" ? "homes" : `${type}s`}/${item.id}`, { method: "DELETE" });
    if (type === "home") setActiveHomeId(null);
    await refresh();
    return true;
  }

  const [title, subtitle] = pageTitles[page] || ["Haven", ""];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <div className="sidebar-head">
          <div className="brand"><BrandMark /> Haven</div>
          <button className="icon-button mobile-only" onClick={() => setMobileNav(false)}><X size={19} /></button>
        </div>
        <nav>
          <p className="nav-label">{isAdmin ? "Администрирование" : "Мой дом"}</p>
          {nav.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${page === id ? "active" : ""}`} onClick={() => { setPage(id); setMobileNav(false); }}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-user">
          <div className="avatar">{user.firstName?.[0] || "U"}</div>
          <div><strong>{user.firstName} {user.lastName}</strong><span>{isAdmin ? "Администратор" : "Владелец дома"}</span></div>
          <button className="icon-button" title="Выйти" onClick={onLogout}><LogOut size={17} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-only" onClick={() => setMobileNav(true)}><Menu size={20} /></button>
          {!isAdmin && (
            <div className="home-controls">
              <div className="home-select">
                <House size={17} />
                <select value={activeHomeId || ""} onChange={(e) => loadUserData(Number(e.target.value))}>
                  {homes.map((home) => <option key={home.id} value={home.id}>{home.name}</option>)}
                </select>
                <ChevronDown size={14} />
              </div>
              {activeHome && <button className="icon-button" title="Настройки дома" onClick={() => openEdit("home", activeHome)}><Settings size={17} /></button>}
            </div>
          )}
          <div className="topbar-actions">
            <button className="theme-toggle" title="Переключить тему" onClick={onToggleTheme}>{theme === "light" ? <Moon size={17} /> : <Sun size={17} />}</button>
            {!isAdmin && <button className="icon-button" title="Поиск" onClick={() => setSearchOpen(true)}><Search size={18} /></button>}
            {!isAdmin && <button className="icon-button notification" title="Уведомления" onClick={() => setPage("events")}><Bell size={18} />{data.events.some((event) => !event.is_read) && <i />}</button>}
            <div className="profile-wrap">
              <button className="top-avatar" title="Профиль" onClick={() => setProfileOpen((value) => !value)}>{user.firstName?.[0]}</button>
              {profileOpen && <div className="profile-menu"><strong>{user.firstName} {user.lastName}</strong><span>{user.email}</span><button onClick={onLogout}><LogOut size={15} /> Выйти</button></div>}
            </div>
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div><h1>{title}</h1><p>{subtitle}</p></div>
            <PageAction page={page} isAdmin={isAdmin} hasHome={Boolean(activeHome)} onClick={openCreate} />
          </div>
          {loading ? <FullLoader compact /> : (
            <>
              {!isAdmin && !activeHome ? <EmptyHome onAdd={() => setModal("home")} /> : null}
              {page === "dashboard" && activeHome && <Dashboard data={data} home={activeHome} />}
              {page === "rooms" && <Rooms rooms={data.rooms} sensors={data.sensors} devices={data.devices} onEdit={(item) => openEdit("room", item)} onDelete={(item) => removeEntity("room", item)} />}
              {page === "sensors" && <Sensors sensors={data.sensors} onEdit={(item) => openEdit("sensor", item)} onDelete={(item) => removeEntity("sensor", item)} />}
              {page === "devices" && <Devices devices={data.devices} onRefresh={refresh} onEdit={(item) => openEdit("device", item)} onDelete={(item) => removeEntity("device", item)} />}
              {page === "events" && <Events events={data.events} homeId={activeHomeId} onRefresh={refresh} />}
              {page === "admin-overview" && <AdminOverview data={adminData} />}
              {page === "admin-users" && <AdminUsers users={adminData.users} onRefresh={refresh} />}
              {page === "admin-catalogs" && <AdminCatalogs data={adminData} onRefresh={refresh} />}
            </>
          )}
        </div>
      </main>
      {modal && <CreateModal type={modal} item={editItem} homeId={activeHomeId} rooms={data.rooms} sensorTypes={data.sensorTypes} deviceTypes={data.deviceTypes} onDelete={async () => { if (await removeEntity(modal, editItem)) { setModal(null); setEditItem(null); } }} onClose={() => { setModal(null); setEditItem(null); }} onCreated={async () => { setModal(null); setEditItem(null); await refresh(); }} />}
      <div className="toast-stack">
        {toasts.map((toast) => <Toast key={toast.id} toast={toast} onClose={() => setToasts((current) => current.filter((item) => item.id !== toast.id))} />)}
      </div>
      {searchOpen && <SearchModal data={data} onClose={() => setSearchOpen(false)} onNavigate={(target) => { setPage(target); setSearchOpen(false); }} />}
    </div>
  );
}

function PageAction({ page, isAdmin, hasHome, onClick }) {
  const actions = { dashboard: ["home", "Добавить дом"], rooms: ["room", "Добавить комнату"], sensors: ["sensor", "Добавить датчик"], devices: ["device", "Добавить устройство"], "admin-catalogs": ["sensor-type", "Добавить тип"] };
  const action = actions[page];
  if (!action || (isAdmin && page !== "admin-catalogs") || (!hasHome && page !== "dashboard" && !isAdmin)) return null;
  return <button className="primary-button" onClick={() => onClick(action[0])}><Plus size={17} /> {action[1]}</button>;
}

function Dashboard({ data, home }) {
  const normal = data.sensors.filter((s) => isNormal(s)).length;
  const online = data.devices.filter((d) => d.is_online).length;
  return (
    <div className="page-stack">
      <section className="summary-grid">
        <Summary icon={House} label="Комнаты" value={data.rooms.length || "—"} note={home.address || "Адрес не указан"} tone="green" />
        <Summary icon={Gauge} label="Датчики в норме" value={`${normal}/${data.sensors.length}`} note="Обновляются в реальном времени" tone="blue" />
        <Summary icon={Lightbulb} label="Устройства онлайн" value={`${online}/${data.devices.length}`} note={`${data.devices.filter((d) => d.status === "on").length} сейчас включено`} tone="yellow" />
        <Summary icon={AlertTriangle} label="Новые события" value={data.events.filter((e) => !e.is_read).length} note="За последнее время" tone="red" />
      </section>
      <section className="section-block">
        <SectionHead title="Текущие показатели" detail="Живое обновление каждые 5 секунд" />
        <div className="sensor-strip">
          {data.sensors.slice(0, 6).map((sensor) => <SensorCard key={sensor.id} sensor={sensor} />)}
          {!data.sensors.length && <EmptyState icon={Gauge} text="Добавьте первый датчик" />}
        </div>
      </section>
      <section className="dashboard-split">
        <div className="section-block chart-block">
          <SectionHead title="История показаний" detail="Реальные данные из базы" />
          <LiveChart sensors={data.sensors} />
        </div>
        <div className="section-block">
          <SectionHead title="Последние события" detail={`${data.events.length} записей`} />
          <EventList events={data.events.slice(0, 5)} />
        </div>
      </section>
    </div>
  );
}

function Summary({ icon: Icon, label, value, note, tone }) {
  return <div className="summary-item"><div className={`summary-icon ${tone}`}><Icon size={20} /></div><div><span>{label}</span><strong>{value}</strong><small>{note}</small></div></div>;
}

function SensorCard({ sensor }) {
  const Icon = sensorIcons[sensor.type_code] || Gauge;
  const normal = isNormal(sensor);
  return <article className="sensor-card">
    <div className="sensor-card-top"><span className={`sensor-icon ${sensor.type_code}`}><Icon size={19} /></span><span className={`status-dot ${normal ? "ok" : "warn"}`}>{normal ? "Норма" : "Внимание"}</span></div>
    <strong>{sensor.current_value ?? "—"} <small>{sensor.unit}</small></strong>
    <p>{sensor.type_name}</p><span>{sensor.room_name}</span>
  </article>;
}

function LiveChart({ sensors }) {
  const [sensorId, setSensorId] = useState(sensors[0]?.id || "");
  const [readings, setReadings] = useState([]);
  const selected = sensors.find((sensor) => sensor.id === Number(sensorId));

  useEffect(() => {
    if (!sensorId) return;
    api(`/sensors/${sensorId}/readings?limit=100`).then((data) => setReadings(data.readings));
  }, [sensorId, selected?.current_value]);

  const chartData = readings.map((reading) => ({
    time: new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(new Date(reading.measured_at)),
    value: Number(reading.reading_value)
  }));

  if (!sensors.length) return <EmptyState icon={Gauge} text="Добавьте датчик, чтобы увидеть историю" />;
  return <><select className="chart-select" value={sensorId} onChange={(event) => setSensorId(Number(event.target.value))}>{sensors.map((sensor) => <option key={sensor.id} value={sensor.id}>{sensor.name} · {sensor.room_name}</option>)}</select><div className="chart"><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 800, height: 260 }}><AreaChart data={chartData}><defs><linearGradient id="temperatureFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2d7d68" stopOpacity={0.3} /><stop offset="100%" stopColor="#2d7d68" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#e8eeeb" vertical={false} /><XAxis dataKey="time" tickLine={false} axisLine={false} fontSize={11} minTickGap={25} /><YAxis domain={["auto", "auto"]} tickLine={false} axisLine={false} fontSize={11} /><Tooltip formatter={(value) => [`${value} ${selected?.unit || ""}`, selected?.type_name || "Значение"]} /><Area isAnimationActive={false} type="monotone" dataKey="value" stroke="#2d7d68" strokeWidth={2.5} fill="url(#temperatureFill)" /></AreaChart></ResponsiveContainer></div></>;
}

function Rooms({ rooms, sensors, devices, onEdit, onDelete }) {
  return <div className="room-grid">{rooms.map((room) => {
    const roomSensors = sensors.filter((s) => s.room_id === room.id);
    const roomDevices = devices.filter((d) => d.room_id === room.id);
    return <article className="room-card" key={room.id}><div className="room-card-head"><div className="room-symbol"><DoorOpen size={22} /></div><div className="entity-actions"><button className="icon-button" title="Редактировать" onClick={() => onEdit(room)}><Pencil size={16} /></button><button className="icon-button danger-button" title="Удалить" onClick={() => onDelete(room)}><Trash2 size={16} /></button></div></div><h3>{room.name}</h3><p>{roomSensors.length} датчиков · {roomDevices.length} устройств</p><div className="room-metrics">{roomSensors.slice(0, 3).map((sensor) => <span key={sensor.id}>{sensor.current_value ?? "—"} {sensor.unit}</span>)}</div><div className="room-devices">{roomDevices.slice(0, 4).map((device) => <i className={device.status === "on" ? "on" : ""} key={device.id} title={device.name}><Lightbulb size={15} /></i>)}</div></article>;
  })}{!rooms.length && <EmptyState icon={House} text="Пока нет комнат" />}</div>;
}

function Sensors({ sensors, onEdit, onDelete }) {
  return <div className="table-wrap"><table><thead><tr><th>Датчик</th><th>Комната</th><th>Значение</th><th>Условие</th><th>Состояние</th><th></th></tr></thead><tbody>{sensors.map((s) => <tr key={s.id}><td><div className="table-title"><span className="table-icon"><Gauge size={17} /></span><div><strong>{s.name}</strong><small>{s.type_name}</small></div></div></td><td>{s.room_name}</td><td className="metric-cell">{s.current_value ?? "—"} {s.unit}</td><td>{formatSensorCondition(s)}</td><td><StatusBadge ok={isNormal(s)} /></td><td><div className="entity-actions"><button className="icon-button" title="Редактировать" onClick={() => onEdit(s)}><Pencil size={15} /></button><button className="icon-button danger-button" title="Удалить" onClick={() => onDelete(s)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table>{!sensors.length && <EmptyState icon={Gauge} text="Пока нет датчиков" />}</div>;
}

function Devices({ devices, onRefresh, onEdit, onDelete }) {
  async function toggle(device) {
    await api(`/devices/${device.id}/status`, { method: "PATCH", body: JSON.stringify({ status: device.status === "on" ? "off" : "on" }) });
    onRefresh();
  }
  return <div className="device-grid">{devices.map((device) => <article className="device-card" key={device.id}><div className="device-head"><span className={`device-icon ${device.status === "on" ? "on" : ""}`}><Lightbulb size={21} /></span><div className="entity-actions"><button className="toggle-button" title={device.status === "on" ? "Выключить" : "Включить"} onClick={() => toggle(device)}>{device.status === "on" ? <ToggleRight size={34} /> : <ToggleLeft size={34} />}</button><button className="icon-button" title="Редактировать" onClick={() => onEdit(device)}><Pencil size={15} /></button><button className="icon-button danger-button" title="Удалить" onClick={() => onDelete(device)}><Trash2 size={15} /></button></div></div><h3>{device.name}</h3><p>{device.type_name} · {device.room_name}</p><div className="device-foot"><span className={`online ${device.is_online ? "" : "offline"}`}><i />{device.is_online ? "В сети" : "Не в сети"}</span><strong>{device.status === "on" ? "Включено" : "Выключено"}</strong></div></article>)}{!devices.length && <EmptyState icon={Lightbulb} text="Пока нет устройств" />}</div>;
}

function Events({ events, homeId, onRefresh }) {
  const [filter, setFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(15);
  const visible = events.filter((event) => {
    if (filter === "all") return true;
    if (filter === "unread") return !event.is_read;
    return event.event_type === filter;
  });
  const displayedEvents = visible.slice(0, visibleCount);

  function changeFilter(value) {
    setFilter(value);
    setVisibleCount(15);
  }

  async function markRead(event) {
    if (!event.is_read) await api(`/events/${event.id}/read`, { method: "PATCH" });
    onRefresh();
  }
  async function markAll() {
    await api("/events/read-all", { method: "PATCH", body: JSON.stringify({ homeId }) });
    onRefresh();
  }
  return <div className="section-block"><div className="events-toolbar"><div className="filter-tabs">{["all", "unread", "warning", "critical"].map((value) => <button key={value} className={filter === value ? "active" : ""} onClick={() => changeFilter(value)}>{({ all: "Все", unread: "Непрочитанные", warning: "Предупреждения", critical: "Критические" })[value]}</button>)}</div><button className="secondary-button compact" onClick={markAll}>Отметить все прочитанными</button></div><EventList events={displayedEvents} onClick={markRead} />{visibleCount < visible.length && <div className="load-more"><button className="secondary-button" onClick={() => setVisibleCount((count) => count + 15)}>Показать еще 15</button><span>Показано {Math.min(visibleCount, visible.length)} из {visible.length}</span></div>}</div>;
}

function EventList({ events, onClick }) {
  if (!events.length) return <EmptyState icon={Bell} text="Событий пока нет" />;
  return <div className="event-list">{events.map((event) => <button className={`event-row ${event.is_read ? "read" : ""}`} key={event.id} onClick={() => onClick?.(event)}><span className={`event-icon ${event.event_type}`}><AlertTriangle size={17} /></span><div><strong>{event.title}</strong><p>{event.message}</p></div><time>{formatDate(event.created_at)}</time></button>)}</div>;
}

function AdminOverview({ data }) {
  return <div className="page-stack"><section className="summary-grid admin-summary"><Summary icon={Users} label="Пользователи" value={data.stats.users || 0} note="Всего аккаунтов" tone="blue" /><Summary icon={Building2} label="Дома" value={data.stats.homes || 0} note="Подключено к системе" tone="green" /><Summary icon={Gauge} label="Датчики" value={data.stats.sensors || 0} note="Передают показатели" tone="yellow" /><Summary icon={Bell} label="События" value={data.stats.events || 0} note="В журнале системы" tone="red" /></section><section className="section-block"><SectionHead title="Состояние платформы" detail="Системные службы" /><div className="system-grid"><SystemLine title="API-сервер" detail="Обработка запросов" /><SystemLine title="База данных MySQL" detail="Хранение данных" /><SystemLine title="Realtime Socket.IO" detail="Передача показателей" /></div></section></div>;
}

function SystemLine({ title, detail }) { return <div className="system-line"><span className="system-check"><ShieldCheck size={20} /></span><div><strong>{title}</strong><small>{detail}</small></div><StatusBadge ok /></div>; }

function AdminUsers({ users, onRefresh }) {
  async function toggle(user) { await api(`/admin/users/${user.id}/status`, { method: "PATCH", body: JSON.stringify({ status: user.status === "active" ? "blocked" : "active" }) }); onRefresh(); }
  return <div className="table-wrap"><table><thead><tr><th>Пользователь</th><th>Роль</th><th>Дата регистрации</th><th>Статус</th><th></th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><div className="table-title"><span className="avatar small">{user.first_name[0]}</span><div><strong>{user.first_name} {user.last_name}</strong><small>{user.email}</small></div></div></td><td>{user.role === "admin" ? "Администратор" : "Пользователь"}</td><td>{formatDate(user.created_at)}</td><td><StatusBadge ok={user.status === "active"} label={user.status === "active" ? "Активен" : "Заблокирован"} /></td><td><button className="secondary-button compact" disabled={user.role === "admin"} onClick={() => toggle(user)}>{user.status === "active" ? "Заблокировать" : "Разблокировать"}</button></td></tr>)}</tbody></table></div>;
}

function AdminCatalogs({ data, onRefresh }) {
  async function editDeviceType(type) {
    const name = window.prompt("Название типа устройства:", type.name);
    if (!name) return;
    const code = window.prompt("Системный код типа:", type.code);
    if (!code) return;
    try {
      await api(`/admin/device-types/${type.id}`, { method: "PATCH", body: JSON.stringify({ name, code }) });
      onRefresh();
    } catch (error) {
      window.alert(error.message);
    }
  }

  async function deleteDeviceType(type) {
    if (!window.confirm(`Удалить тип устройства «${type.name}»?\n\nУдаление возможно только если этот тип не используется.`)) return;
    try {
      await api(`/admin/device-types/${type.id}`, { method: "DELETE" });
      onRefresh();
    } catch (error) {
      window.alert(error.message.includes("used by") ? "Нельзя удалить тип: он используется существующими устройствами." : error.message);
    }
  }

  return <div className="page-stack"><div className="catalog-grid"><section className="section-block"><SectionHead title="Типы датчиков" detail={`${data.sensorTypes.length} типов`} /><div className="catalog-list">{data.sensorTypes.map((type) => <div key={type.id}><span className="table-icon"><Gauge size={17} /></span><div><strong>{type.name}</strong><small>{type.code} · {type.unit || "без единицы"}</small></div></div>)}</div></section><section className="section-block"><SectionHead title="Типы устройств" detail={`${data.deviceTypes.length} типов`} /><div className="catalog-list">{data.deviceTypes.map((type) => <div key={type.id}><span className="table-icon"><Lightbulb size={17} /></span><div><strong>{type.name}</strong><small>{type.code}</small></div><div className="catalog-actions"><button className="icon-button" title="Редактировать тип устройства" onClick={() => editDeviceType(type)}><Pencil size={15} /></button><button className="icon-button danger-button" title="Удалить тип устройства" onClick={() => deleteDeviceType(type)}><Trash2 size={15} /></button></div></div>)}</div></section></div><DeviceTypeRequests requests={data.deviceTypeRequests} onRefresh={onRefresh} /></div>;
}

function DeviceTypeRequests({ requests = [], onRefresh }) {
  async function review(request, status) {
    let adminComment = "";
    let code;
    if (status === "approved") code = window.prompt("Код нового типа устройства:", request.name.toLowerCase().replace(/\s+/g, "_"));
    else adminComment = window.prompt("Причина отклонения:", "") || "";
    if (status === "approved" && !code) return;
    await api(`/admin/device-type-requests/${request.id}`, { method: "PATCH", body: JSON.stringify({ status, adminComment, code }) });
    onRefresh();
  }

  return <section className="section-block"><SectionHead title="Предложения пользователей" detail={`${requests.filter((request) => request.status === "pending").length} ожидают решения`} /><div className="request-list">{requests.map((request) => <article className="request-row" key={request.id}><span className={`request-status ${request.status}`}>{({ pending: "Ожидает", approved: "Одобрено", rejected: "Отклонено" })[request.status]}</span><div><strong>{request.name}</strong><p>{request.description || "Без описания"}</p><small>{request.user_name} · {request.user_email}</small></div>{request.status === "pending" && <div className="request-actions"><button className="secondary-button compact" onClick={() => review(request, "rejected")}>Отклонить</button><button className="primary-button compact" onClick={() => review(request, "approved")}>Одобрить</button></div>}</article>)}{!requests.length && <EmptyState icon={Lightbulb} text="Предложений пока нет" />}</div></section>;
}

function CreateModal({ type, item, homeId, rooms, sensorTypes = [], deviceTypes = [], onDelete, onClose, onCreated }) {
  const editing = Boolean(item);
  const configs = {
    home: { title: editing ? "Настройки дома" : "Новый дом", fields: [["name", "Название"], ["address", "Адрес"]], path: "/homes" },
    room: { title: editing ? "Редактировать комнату" : "Новая комната", fields: [["name", "Название"], ["floorNumber", "Этаж", "number"]], path: "/rooms" },
    sensor: { title: editing ? "Редактировать датчик" : "Новый датчик", fields: [["name", "Название"], ["roomId", "Комната", "room"], ["sensorTypeId", "Тип датчика", "sensor-type"], ["minThreshold", "Минимальная норма", "number"], ["maxThreshold", "Максимальная норма", "number"]], path: "/sensors" },
    device: { title: editing ? "Редактировать устройство" : "Новое устройство", fields: [["name", "Название"], ["roomId", "Комната", "room"], ["deviceTypeId", "Тип устройства", "device-type"]], path: "/devices" },
    "sensor-type": { title: "Новый тип датчика", fields: [["name", "Название"], ["code", "Код"], ["unit", "Единица измерения"]], path: "/admin/sensor-types" }
  };
  const config = configs[type];
  const [form, setForm] = useState(item ? {
    name: item.name || "",
    address: item.address || "",
    floorNumber: item.floor_number ?? 1,
    roomId: item.room_id ?? "",
    sensorTypeId: item.sensor_type_id ?? "",
    deviceTypeId: item.device_type_id ?? "",
    minThreshold: item.min_threshold ?? "",
    maxThreshold: item.max_threshold ?? ""
  } : type === "room" ? { homeId } : {});
  const [error, setError] = useState("");
  const [suggestingType, setSuggestingType] = useState(false);
  const [suggestion, setSuggestion] = useState({ name: "", description: "" });
  const selectedSensorType = sensorTypes.find((item) => item.id === Number(form.sensorTypeId));

  function updateField(key, value, kind) {
    if (kind === "sensor-type") {
      const selected = sensorTypes.find((item) => item.id === Number(value));
      setForm({
        ...form,
        sensorTypeId: Number(value),
        minThreshold: selected?.min_normal_value ?? "",
        maxThreshold: selected?.max_normal_value ?? ""
      });
      return;
    }
    setForm({ ...form, [key]: ["number", "room", "device-type"].includes(kind) ? Number(value) : value });
  }

  async function submit(event) {
    event.preventDefault();
    try {
      await api(`${config.path}${editing ? `/${item.id}` : ""}`, { method: editing ? "PATCH" : "POST", body: JSON.stringify(type === "room" ? { ...form, homeId } : form) });
      onCreated();
    } catch (err) { setError(err.message); }
  }

  async function submitSuggestion(event) {
    event.preventDefault();
    try {
      await api("/devices/type-requests", { method: "POST", body: JSON.stringify(suggestion) });
      setSuggestingType(false);
      setSuggestion({ name: "", description: "" });
      setError("");
      window.alert("Предложение отправлено администратору");
    } catch (err) {
      setError(err.message);
    }
  }

  if (suggestingType) return <div className="modal-backdrop" onMouseDown={onClose}><form className="modal" onSubmit={submitSuggestion} onMouseDown={(event) => event.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">Предложение</p><h2>Новый тип устройства</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={19} /></button></div><div className="modal-fields single"><Field label="Название типа" value={suggestion.name} onChange={(name) => setSuggestion({ ...suggestion, name })} /><label><span>Описание и назначение</span><textarea required value={suggestion.description} onChange={(event) => setSuggestion({ ...suggestion, description: event.target.value })} /></label></div>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setSuggestingType(false)}>Назад</button><button className="primary-button">Отправить предложение</button></div></form></div>;

  return <div className="modal-backdrop" onMouseDown={onClose}><form className="modal" onSubmit={submit} onMouseDown={(e) => e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">{editing ? "Редактирование" : "Добавление"}</p><h2>{config.title}</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={19} /></button></div><div className="modal-fields">{config.fields.map(([key, label, kind]) => {
    if (type === "sensor" && selectedSensorType?.alert_mode === "boolean" && ["minThreshold", "maxThreshold"].includes(key)) return null;
    if (type === "sensor" && selectedSensorType?.alert_mode === "maximum" && key === "minThreshold") return null;
    if (kind === "room") return <SelectField key={key} label={label} value={form[key]} placeholder="Выберите комнату" options={rooms} onChange={(value) => updateField(key, value, kind)} />;
    if (kind === "sensor-type") return <SelectField key={key} label={label} value={form[key]} placeholder="Выберите тип датчика" options={sensorTypes} onChange={(value) => updateField(key, value, kind)} />;
    if (kind === "device-type") return <SelectField key={key} label={label} value={form[key]} placeholder="Выберите тип устройства" options={deviceTypes} onChange={(value) => updateField(key, value, kind)} />;
    return <Field key={key} label={label} type={kind || "text"} value={form[key] ?? ""} onChange={(value) => updateField(key, value, kind)} />;
  })}</div>{type === "device" && !editing && <button type="button" className="suggest-type-button" onClick={() => setSuggestingType(true)}>Нет нужного типа? Предложить новый</button>}{selectedSensorType && <div className="type-preview"><div><span>Единица измерения</span><strong>{selectedSensorType.unit || "Без единицы"}</strong></div><div><span>Правило контроля</span><strong>{formatSensorTypeCondition(selectedSensorType)}</strong></div></div>}{error && <div className="form-error">{error}</div>}<div className="modal-actions">{editing && type === "home" && <button type="button" className="secondary-button delete-modal-button" onClick={onDelete}><Trash2 size={15} /> Удалить дом</button>}<span className="modal-spacer" /><button type="button" className="secondary-button" onClick={onClose}>Отмена</button><button className="primary-button">{editing ? "Сохранить" : "Добавить"}</button></div></form></div>;
}

function Field({ label, type = "text", value, onChange }) { return <label><span>{label}</span><input required type={type} value={value} onChange={(e) => onChange(e.target.value)} /></label>; }
function SelectField({ label, value, placeholder, options, onChange }) { return <label><span>{label}</span><select required value={value || ""} onChange={(e) => onChange(e.target.value)}><option value="">{placeholder}</option>{options.map((option) => <option key={option.id} value={option.id}>{option.name}{option.unit ? ` (${option.unit})` : ""}</option>)}</select></label>; }
function Toast({ toast, onClose }) { return <div className={`toast ${toast.type}`}><span className="toast-icon"><AlertTriangle size={19} /></span><div><strong>{toast.title}</strong><p>{toast.message}</p></div><button className="icon-button" onClick={onClose}><X size={16} /></button></div>; }
function SearchModal({ data, onClose, onNavigate }) {
  const [query, setQuery] = useState("");
  const items = [
    ...data.rooms.map((item) => ({ ...item, category: "Комната", page: "rooms" })),
    ...data.sensors.map((item) => ({ ...item, category: "Датчик", page: "sensors", detail: item.room_name })),
    ...data.devices.map((item) => ({ ...item, category: "Устройство", page: "devices", detail: item.room_name })),
    ...data.events.map((item) => ({ ...item, name: item.title, category: "Событие", page: "events", detail: item.message }))
  ].filter((item) => item.name?.toLowerCase().includes(query.toLowerCase()));

  return <div className="modal-backdrop search-backdrop" onMouseDown={onClose}><div className="search-modal" onMouseDown={(event) => event.stopPropagation()}><div className="search-input"><Search size={18} /><input autoFocus placeholder="Найти комнату, датчик или устройство" value={query} onChange={(event) => setQuery(event.target.value)} /><button className="icon-button" onClick={onClose}><X size={17} /></button></div><div className="search-results">{query && items.slice(0, 12).map((item) => <button key={`${item.category}-${item.id}`} onClick={() => onNavigate(item.page)}><span className="table-icon">{item.page === "rooms" ? <House size={16} /> : item.page === "devices" ? <Lightbulb size={16} /> : item.page === "events" ? <Bell size={16} /> : <Gauge size={16} />}</span><div><strong>{item.name}</strong><small>{item.category}{item.detail ? ` · ${item.detail}` : ""}</small></div></button>)}{query && !items.length && <EmptyState icon={Search} text="Ничего не найдено" />}{!query && <p className="search-hint">Начните вводить название объекта</p>}</div></div></div>;
}
function BrandMark() { return <span className="brand-mark"><House size={17} strokeWidth={2.4} /></span>; }
function SectionHead({ title, detail }) { return <div className="section-head"><h2>{title}</h2><span>{detail}</span></div>; }
function StatusBadge({ ok, label }) { return <span className={`status-badge ${ok ? "ok" : "warn"}`}><i />{label || (ok ? "Норма" : "Внимание")}</span>; }
function EmptyState({ icon: Icon, text }) { return <div className="empty-state"><Icon size={25} /><span>{text}</span></div>; }
function EmptyHome({ onAdd }) { return <div className="empty-home"><House size={30} /><h2>Создайте свой первый дом</h2><p>После этого можно будет добавить комнаты, датчики и устройства.</p><button className="primary-button" onClick={onAdd}><Plus size={17} /> Добавить дом</button></div>; }
function FullLoader({ compact }) { return <div className={`loader ${compact ? "compact" : ""}`}><span /><p>Загружаем данные</p></div>; }
function formatSensorCondition(sensor) {
  if (sensor.alert_mode === "boolean") return "Событие при обнаружении";
  if (sensor.alert_mode === "maximum") return `До ${sensor.max_threshold ?? "—"}${sensor.unit ? ` ${sensor.unit}` : ""}`;
  return `${sensor.min_threshold ?? "—"}–${sensor.max_threshold ?? "—"}${sensor.unit ? ` ${sensor.unit}` : ""}`;
}
function formatSensorTypeCondition(type) {
  if (type.alert_mode === "boolean") return "Событие при обнаружении";
  if (type.alert_mode === "maximum") return `До ${type.max_normal_value ?? "—"}${type.unit ? ` ${type.unit}` : ""}`;
  return `${type.min_normal_value ?? "—"}–${type.max_normal_value ?? "—"}${type.unit ? ` ${type.unit}` : ""}`;
}
function isNormal(sensor) {
  const value = Number(sensor.current_value);
  if (sensor.alert_mode === "boolean") return value !== 1;
  if (sensor.alert_mode === "maximum") return sensor.max_threshold == null || value <= Number(sensor.max_threshold);
  return (sensor.min_threshold == null || value >= Number(sensor.min_threshold)) && (sensor.max_threshold == null || value <= Number(sensor.max_threshold));
}
function formatDate(date) { return new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(date)); }

export default App;



