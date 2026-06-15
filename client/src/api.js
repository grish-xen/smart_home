const API_URL = "http://localhost:5000/api";

export function getToken() {
  return localStorage.getItem("smart-home-token");
}

export function setToken(token) {
  if (token) localStorage.setItem("smart-home-token", token);
  else localStorage.removeItem("smart-home-token");
}

export async function api(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...options.headers
    }
  });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Не удалось выполнить запрос");
  return data;
}

export const socketUrl = "http://localhost:5000";
