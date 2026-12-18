import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_CONFIG } from "../../mobileConfig";
import bleHubService from "./bleHubService";
import {
  normalizeBaseUrl,
  normalizeLiveStatus,
  resolveMediaUrl,
  SERVER_HTTP_ACTIONS,
} from "./statusNormalizer";

const STORAGE_KEY = "@piai_driver_connection_v2";

const DEFAULT_SESSION = {
  channel: "server_http", // "server_http" | "ble"
  serverUrl: DEFAULT_CONFIG.SERVER_URL,
  vehicleId: DEFAULT_CONFIG.VEHICLE_ID,
  username: "",
  role: "driver_phone", // "driver_phone" | "operator" | "admin"
  isAdmin: false,
  driverId: "",
  driverName: "Tài xế",
  serverToken: "",
  bleAutoRelay: true,
};

let session = { ...DEFAULT_SESSION };

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || DEFAULT_CONFIG.TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });

    const ct = res.headers.get("content-type") || "";
    const body = ct.includes("application/json")
      ? await res.json()
      : { ok: res.ok, detail: await res.text() };

    if (!res.ok) {
      const msg =
        body?.detail ||
        body?.error ||
        body?.message ||
        `HTTP ${res.status}`;
      throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
    }
    return body;
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error(
        `Hết thời gian kết nối (${Math.round(timeoutMs / 1000)}s). Kiểm tra lại địa chỉ Server hoặc mạng.`,
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function persistSession() {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session)).catch(
    () => {},
  );
}

export const piAiApiService = {
  async init() {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        session = {
          ...DEFAULT_SESSION,
          ...parsed,
          channel: parsed.channel === "ble" ? "ble" : "server_http",
          serverUrl: normalizeBaseUrl(
            parsed.serverUrl,
            DEFAULT_CONFIG.SERVER_URL,
          ),
        };
      }
    } catch {
      session = { ...DEFAULT_SESSION };
    }
    return this.getSession();
  },

  getSession() {
    const bleState = bleHubService.getState();
    const isServerLoggedIn = Boolean(session.serverToken);
    const isBleConnected = Boolean(bleState.connected);
    return {
      ...session,
      isServerPaired: isServerLoggedIn,
      isServerLoggedIn,
      isBleConnected,
      bleDeviceName: bleState.deviceName || "",
      isAdmin:
        Boolean(session.isAdmin) ||
        session.role === "admin" ||
        session.role === "operator",
      isReady:
        session.channel === "ble"
          ? isBleConnected || isServerLoggedIn
          : isServerLoggedIn,
    };
  },

  async updateSettings(patch = {}) {
    session = {
      ...session,
      ...patch,
      serverUrl: normalizeBaseUrl(
        patch.serverUrl !== undefined ? patch.serverUrl : session.serverUrl,
        DEFAULT_CONFIG.SERVER_URL,
      ),
      vehicleId:
        String(
          patch.vehicleId !== undefined ? patch.vehicleId : session.vehicleId,
        )
          .trim()
          .toUpperCase() || DEFAULT_CONFIG.VEHICLE_ID,
    };
    await persistSession();
    return this.getSession();
  },

  async clearSession() {
    session = {
      ...DEFAULT_SESSION,
      serverUrl: session.serverUrl,
      vehicleId: session.vehicleId,
    };
    await persistSession();
    return this.getSession();
  },

  // Đăng nhập trực tiếp bằng Tài khoản (driver / admin) -> luồng duy nhất Expo => Server => Pi
  async loginWithAccount({ serverUrl, username, password, vehicleId }) {
    const cleanUrl = normalizeBaseUrl(serverUrl, session.serverUrl);
    const cleanUser = String(username || "").trim();
    const cleanPass = String(password || "");
    const cleanVid = String(vehicleId || session.vehicleId)
      .trim()
      .toUpperCase();

    if (!cleanUrl) throw new Error("Vui lòng nhập địa chỉ Server PC (:5000).");
    if (!cleanUser) throw new Error("Vui lòng nhập tên đăng nhập.");
    if (!cleanPass) throw new Error("Vui lòng nhập mật khẩu.");

    const res = await fetchJson(`${cleanUrl}/api/v1/auth/account_login`, {
      method: "POST",
      body: JSON.stringify({
        username: cleanUser,
        password: cleanPass,
        vehicle_id: cleanVid || undefined,
      }),
    });

    const token = res?.token;
    if (!token) {
      throw new Error("Server không trả về token đăng nhập.");
    }

    const role = String(res?.role || "driver_phone");
    session = {
      ...session,
      channel: "server_http",
      serverUrl: cleanUrl,
      vehicleId: String(res?.vehicle_id || cleanVid || "XE-01")
        .trim()
        .toUpperCase(),
      username: res?.username || cleanUser,
      role,
      isAdmin: Boolean(res?.is_admin) || role === "admin" || role === "operator",
      driverId: res?.driver_id || cleanUser.toUpperCase(),
      driverName: res?.driver_name || cleanUser,
      serverToken: token,
    };
    await persistSession();
    return this.getSession();
  },

  // Lấy trạng thái trực tiếp buồng lái qua Server (Expo <= Server <= Pi)
  async fetchLiveStatus() {
    if (!session.serverToken) return null;
    const qs = encodeURIComponent(session.vehicleId);
    const raw = await fetchJson(
      `${session.serverUrl}/api/v1/phone/status?vehicle_id=${qs}`,
      {
        headers: { Authorization: `Bearer ${session.serverToken}` },
        timeoutMs: 8000,
      },
    );
    return normalizeLiveStatus(raw, "server_http");
  },

  // Gửi lệnh điều khiển buồng lái IoT: ưu tiên BLE nếu đang chọn kênh BLE dự phòng, ngược lại gửi qua Server
  async sendCabinAction(action, detail = {}) {
    const bleState = bleHubService.getState();
    if (session.channel === "ble" && bleState.connected) {
      const res = await bleHubService.sendAction(action);
      return {
        ok: true,
        channel: "ble",
        action,
        raw: res,
      };
    }

    if (!session.serverToken) {
      if (bleState.connected) {
        const res = await bleHubService.sendAction(action);
        return { ok: true, channel: "ble", action, raw: res };
      }
      throw new Error(
        "Chưa đăng nhập Server hoặc kết nối BLE. Hãy chạm nút Kết nối trên thanh tiêu đề.",
      );
    }
    if (!SERVER_HTTP_ACTIONS.has(action)) {
      throw new Error(`Lệnh không được hỗ trợ: ${action}`);
    }

    try {
      const res = await fetchJson(`${session.serverUrl}/api/v1/phone/action`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.serverToken}` },
        body: JSON.stringify({
          vehicle_id: session.vehicleId,
          action,
          detail,
        }),
      });
      return {
        ok: true,
        channel: "server_http",
        action,
        raw: res,
      };
    } catch (err) {
      // Tự động fallback sang BLE nếu Server mất mạng nhưng BLE ESP32 #2 đang kết nối
      if (bleHubService.getState().connected) {
        const res = await bleHubService.sendAction(action);
        return {
          ok: true,
          channel: "ble_fallback",
          action,
          raw: res,
        };
      }
      throw err;
    }
  },

  // Lấy Điểm Uy Tín (/100), Lịch sử chuyến đi & Danh sách Vi phạm AI từ Server
  async fetchScoreAndViolations() {
    if (!session.serverToken) return null;
    const qs = encodeURIComponent(session.vehicleId);
    const data = await fetchJson(
      `${session.serverUrl}/api/v1/phone/score_summary?vehicle_id=${qs}`,
      {
        headers: { Authorization: `Bearer ${session.serverToken}` },
      },
    );
    if (data?.driver_name && data.driver_name !== session.driverName && !session.isAdmin) {
      session.driverName = data.driver_name;
      persistSession();
    }
    return data;
  },

  // Gửi đơn Khiếu nại 48h lên Server
  async submitDispute({ violationEventId, reasonCode, explanation }) {
    if (!session.serverToken) {
      throw new Error("Cần đăng nhập tài khoản Server để gửi đơn khiếu nại.");
    }
    return await fetchJson(`${session.serverUrl}/api/v1/phone/disputes`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.serverToken}` },
      body: JSON.stringify({
        vehicle_id: session.vehicleId,
        violation_event_id: violationEventId,
        reason_code: reasonCode,
        explanation,
      }),
    });
  },

  // Gửi GPS điện thoại dự phòng (lên Server và/hoặc qua BLE sang ESP32 #2 -> Pi)
  async sendPhoneGps({ lat, lon, speedKmh = 0, accuracyM = 15, heading = 0 }) {
    const tasks = [];
    if (bleHubService.getState().connected) {
      tasks.push(
        bleHubService
          .sendPhoneGps({ lat, lon, speedKmh, accuracyM, heading })
          .catch(() => null),
      );
    }
    if (session.serverToken) {
      tasks.push(
        fetchJson(`${session.serverUrl}/api/v1/phone/telemetry`, {
          method: "POST",
          headers: { Authorization: `Bearer ${session.serverToken}` },
          body: JSON.stringify({
            vehicle_id: session.vehicleId,
            phone_gps: {
              lat,
              lon,
              speed_kmh: speedKmh,
              accuracy_m: accuracyM,
              heading,
              ts: Date.now() / 1000,
            },
          }),
        }),
      );
    }
    if (tasks.length === 0) return null;
    const results = await Promise.all(tasks);
    return results[results.length - 1];
  },

  // Chuyển tiếp gói dữ liệu từ BLE ESP32 #2 lên Server qua 4G khi xe/Pi mất Wi-Fi (BLE Relay)
  async relayBlePacketToServer(relayPacket) {
    if (!session.serverToken || !session.bleAutoRelay || !relayPacket) {
      return null;
    }
    return await fetchJson(`${session.serverUrl}/api/v1/phone/telemetry`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.serverToken}` },
      body: JSON.stringify({
        vehicle_id: session.vehicleId,
        relay_packet: {
          ...relayPacket,
          relayed_via: "expo_ble_4g",
          relayed_at: Date.now() / 1000,
        },
      }),
      timeoutMs: 6000,
    });
  },

  // ---------------- Admin APIs (thay thế Web Admin cũ) ----------------
  async fetchAdminVehicles() {
    if (!session.serverToken) return [];
    const data = await fetchJson(`${session.serverUrl}/api/v1/vehicles`, {
      headers: { Authorization: `Bearer ${session.serverToken}` },
    });
    return data?.vehicles || [];
  },

  async fetchAdminDisputes(vehicleId = "") {
    if (!session.serverToken) return [];
    const qs = vehicleId ? `?vehicle_id=${encodeURIComponent(vehicleId)}` : "";
    const data = await fetchJson(`${session.serverUrl}/api/v1/disputes${qs}`, {
      headers: { Authorization: `Bearer ${session.serverToken}` },
    });
    return data?.disputes || [];
  },

  async resolveAdminDispute(disputeId, decision, responseNote = "") {
    if (!session.serverToken) {
      throw new Error("Cần đăng nhập tài khoản Admin.");
    }
    return await fetchJson(
      `${session.serverUrl}/api/v1/disputes/${encodeURIComponent(disputeId)}/resolve`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${session.serverToken}` },
        body: JSON.stringify({
          decision,
          response_note: responseNote,
        }),
      },
    );
  },

  async sendAdminCommand(vehicleId, cmd, payload = {}) {
    if (!session.serverToken) {
      throw new Error("Cần đăng nhập tài khoản Admin.");
    }
    return await fetchJson(`${session.serverUrl}/api/v1/server/command`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.serverToken}` },
      body: JSON.stringify({
        vehicle_id: vehicleId || session.vehicleId,
        cmd,
        payload,
      }),
    });
  },

  resolveEvidenceUrl(rawUrl) {
    return resolveMediaUrl(session.serverUrl, rawUrl);
  },

  getEvidenceHeaders() {
    if (!session.serverToken) return undefined;
    return { Authorization: `Bearer ${session.serverToken}` };
  },

  resolveEvidenceExternalUrl(rawUrl) {
    const url = resolveMediaUrl(session.serverUrl, rawUrl);
    if (!url || !session.serverToken) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}token=${encodeURIComponent(session.serverToken)}`;
  },
};

export default piAiApiService;
