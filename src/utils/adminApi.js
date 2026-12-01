export const ADMIN_API_URL = "http://localhost:3000";
export const ADMIN_TOKEN_KEY = "unib_admin_session";

export async function adminApi(path, options = {}, token = localStorage.getItem(ADMIN_TOKEN_KEY)) {
  const headers = new Headers(options.headers ?? {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${ADMIN_API_URL}${path}`, {
    ...options,
    headers,
  });
  const text = await response.text();
  let payload = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`Server returned an invalid response (${response.status}).`);
    }
  }
  if (!response.ok) {
    const error = new Error(payload.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return payload;
}
