/**
 * Native BLE Nordic UART Service (NUS) client for ESP32 #2 (PI_AI_HUB_*).
 *
 * - Works natively in Expo Development Build / Standalone APK/IPA when
 *   `react-native-ble-plx` is linked.
 * - Fails safely (never crashes) when running inside Expo Go on iPhone/Android.
 * - Matches contracts/ble_protocol_contract.json 100%.
 */

export const BLE_NUS = {
  DEVICE_NAME_PREFIX: "PI_AI_HUB_",
  SERVICE_UUID: "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
  CHAR_RX_UUID: "6e400002-b5a3-f393-e0a9-e50e24dcca9e", // Phone -> ESP32 #2 (write)
  CHAR_TX_UUID: "6e400003-b5a3-f393-e0a9-e50e24dcca9e", // ESP32 #2 -> Phone (notify)
};

export const BLE_ACTION_MAP = {
  MUTE_ALERT: "MUTE",
  DISMISS_DROWSY_ALARM: "DISMISS_ALARM",
  MODE_AUTO: "MODE_AUTO",
  MODE_PAUSE_30M: "MODE_PAUSE",
  MODE_REST_OFF: "MODE_SLEEP",
  SOS: "SOS",
  ACK_AWAKE: "ACK",
  REST_BREAK_START: "REST_START",
  REST_BREAK_END: "REST_END",
  CALIBRATE_LOCK: "CALIBRATE",
  STATUS: "STATUS",
};

const B64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function encodeBase64(text) {
  const str = String(text ?? "");
  const bytes = [];
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 128) {
      bytes.push(code);
    } else if (code < 2048) {
      bytes.push(192 | (code >> 6), 128 | (code & 63));
    } else {
      bytes.push(
        224 | (code >> 12),
        128 | ((code >> 6) & 63),
        128 | (code & 63),
      );
    }
  }
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const trip = (b1 << 16) | (b2 << 8) | b3;
    out += B64_CHARS[(trip >> 18) & 63];
    out += B64_CHARS[(trip >> 12) & 63];
    out += i + 1 < bytes.length ? B64_CHARS[(trip >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? B64_CHARS[trip & 63] : "=";
  }
  return out;
}

export function decodeBase64(b64) {
  const clean = String(b64 ?? "").replace(/[^A-Za-z0-9+/=]/g, "");
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = B64_CHARS.indexOf(clean[i]);
    const c2 = B64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === "=" ? -1 : B64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === "=" ? -1 : B64_CHARS.indexOf(clean[i + 3]);
    if (c1 < 0 || c2 < 0) break;
    bytes.push((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) bytes.push(((c2 & 15) << 4) | (c3 >> 2));
    if (c4 >= 0) bytes.push(((c3 & 3) << 6) | c4);
  }
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

export function mapActionToBleCommand(action) {
  return BLE_ACTION_MAP[String(action || "").toUpperCase()] || null;
}

export function formatPhoneGpsCommand({
  lat,
  lon,
  speedKmh = 0,
  accuracyM = 15,
  heading = 0,
}) {
  return `PHGPS:${Number(lat).toFixed(6)},${Number(lon).toFixed(6)},${Number(speedKmh).toFixed(1)},${Number(accuracyM).toFixed(1)},${Number(heading).toFixed(1)}`;
}

/**
 * Parse one newline-terminated BLE NUS notification line from ESP32 #2.
 */
export function parseBleLine(rawLine) {
  const line = String(rawLine || "").trim();
  if (!line) return null;

  if (line.startsWith("ALERT:")) {
    const body = line.slice(6);
    const sep = body.indexOf("|");
    const alertType = (sep >= 0 ? body.slice(0, sep) : body).trim().toUpperCase();
    const detail = sep >= 0 ? body.slice(sep + 1).trim() : "";
    const isInfo =
      alertType.startsWith("CALIB_") ||
      alertType === "INFO" ||
      alertType === "MODE_AUTO";
    return { kind: "ALERT", alertType, detail, isInfo, raw: line };
  }

  if (line.startsWith("GPS:")) {
    try {
      const payload = JSON.parse(line.slice(4));
      return { kind: "GPS", payload, raw: line };
    } catch {
      return { kind: "GPS_RAW", raw: line };
    }
  }

  if (line.startsWith("STATUS:")) {
    try {
      const payload = JSON.parse(line.slice(7));
      return { kind: "STATUS", payload, raw: line };
    } catch {
      return { kind: "STATUS_RAW", raw: line };
    }
  }

  if (line.startsWith("OK:")) {
    return { kind: "OK", message: line.slice(3).trim(), raw: line };
  }

  if (line.startsWith("WARN:")) {
    return { kind: "WARN", message: line.slice(5).trim(), raw: line };
  }

  if (line.startsWith("ERR:")) {
    return { kind: "ERR", message: line.slice(4).trim(), raw: line };
  }

  return { kind: "OTHER", raw: line };
}

class BleHubService {
  constructor() {
    this._manager = null;
    this._device = null;
    this._txSub = null;
    this._rxBuffer = "";
    this._listeners = new Set();
    this._state = {
      nativeSupported: false,
      scanning: false,
      connected: false,
      deviceId: "",
      deviceName: "",
      lastLine: "",
      lastGps: null,
      lastStatus: null,
      lastAlert: null,
    };
  }

  _tryLoadBlePlx() {
    try {
      // Dynamic require so Expo Go never crashes at module load time
      // eslint-disable-next-line global-require
      const rn = require("react-native");
      if (!rn?.NativeModules?.BleClientManager && !rn?.NativeModules?.BleManager) {
        return null;
      }
      // eslint-disable-next-line global-require
      const mod = require("react-native-ble-plx");
      return mod?.BleManager || null;
    } catch {
      return null;
    }
  }

  isNativeBleAvailable() {
    const ok = Boolean(this._tryLoadBlePlx());
    this._state.nativeSupported = ok;
    return ok;
  }

  getState() {
    return {
      ...this._state,
      nativeSupported: this.isNativeBleAvailable(),
    };
  }

  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emit(event) {
    for (const fn of this._listeners) {
      try {
        fn(event, this.getState());
      } catch {
        // Ignore subscriber error
      }
    }
  }

  _ensureManager() {
    if (this._manager) return this._manager;
    const BleManagerCtor = this._tryLoadBlePlx();
    if (!BleManagerCtor) {
      throw new Error(
        "Ứng dụng đang chạy trên Expo Go nên chưa có driver Bluetooth Native. Hãy dùng bản Expo Development Build / APK của nhóm để kết nối BLE trực tiếp.",
      );
    }
    this._manager = new BleManagerCtor();
    return this._manager;
  }

  async scanForHubs(onDeviceFound, timeoutMs = 8000) {
    const manager = this._ensureManager();
    this._state.scanning = true;
    this._emit({ kind: "STATE" });

    const seen = new Map();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        manager.stopDeviceScan();
        this._state.scanning = false;
        this._emit({ kind: "STATE" });
        resolve(Array.from(seen.values()));
      }, timeoutMs);

      manager.startDeviceScan(null, null, (err, device) => {
        if (err) {
          clearTimeout(timer);
          manager.stopDeviceScan();
          this._state.scanning = false;
          this._emit({ kind: "STATE" });
          reject(err);
          return;
        }
        const name = device?.name || device?.localName || "";
        if (name.startsWith(BLE_NUS.DEVICE_NAME_PREFIX)) {
          if (!seen.has(device.id)) {
            const item = {
              id: device.id,
              name,
              rssi: device.rssi ?? null,
            };
            seen.set(device.id, item);
            if (onDeviceFound) onDeviceFound(item);
          }
        }
      });
    });
  }

  async connect(deviceId) {
    const manager = this._ensureManager();
    manager.stopDeviceScan();
    this._state.scanning = false;

    const dev = await manager.connectToDevice(deviceId, { timeout: 10000 });
    await dev.discoverAllServicesAndCharacteristics();
    this._device = dev;
    this._rxBuffer = "";
    this._state.connected = true;
    this._state.deviceId = dev.id;
    this._state.deviceName = dev.name || dev.localName || "PI_AI_HUB";
    this._emit({ kind: "CONNECTED" });

    dev.onDisconnected(() => {
      this._state.connected = false;
      this._device = null;
      this._emit({ kind: "DISCONNECTED" });
    });

    this._txSub = dev.monitorCharacteristicForService(
      BLE_NUS.SERVICE_UUID,
      BLE_NUS.CHAR_TX_UUID,
      (err, ch) => {
        if (err || !ch?.value) return;
        const chunk = decodeBase64(ch.value);
        this._rxBuffer += chunk;
        let idx = this._rxBuffer.indexOf("\n");
        while (idx >= 0) {
          const rawLine = this._rxBuffer.slice(0, idx).replace(/\r$/, "");
          this._rxBuffer = this._rxBuffer.slice(idx + 1);
          const parsed = parseBleLine(rawLine);
          if (parsed) {
            this._state.lastLine = parsed.raw;
            if (parsed.kind === "GPS" && parsed.payload) {
              this._state.lastGps = parsed.payload;
            } else if (parsed.kind === "STATUS" && parsed.payload) {
              this._state.lastStatus = parsed.payload;
            } else if (parsed.kind === "ALERT") {
              this._state.lastAlert = parsed;
            }
            this._emit(parsed);
          }
          idx = this._rxBuffer.indexOf("\n");
        }
      },
    );

    await this.sendCommand("STATUS").catch(() => {});
    return this.getState();
  }

  async disconnect() {
    try {
      if (this._txSub) {
        this._txSub.remove();
        this._txSub = null;
      }
      if (this._device) {
        await this._device.cancelConnection();
        this._device = null;
      }
    } finally {
      this._state.connected = false;
      this._state.deviceId = "";
      this._state.deviceName = "";
      this._emit({ kind: "DISCONNECTED" });
    }
  }

  async sendCommand(rawCmd) {
    if (!this._device || !this._state.connected) {
      throw new Error("Chưa kết nối BLE tới ESP32 #2 (PI_AI_HUB).");
    }
    const line = `${String(rawCmd || "").trim()}\n`;
    await this._device.writeCharacteristicWithResponseForService(
      BLE_NUS.SERVICE_UUID,
      BLE_NUS.CHAR_RX_UUID,
      encodeBase64(line),
    );
    return { ok: true, command: line.trim() };
  }

  async sendAction(action) {
    const cmd = mapActionToBleCommand(action);
    if (!cmd) {
      throw new Error(`Lệnh ${action} chưa ánh xạ sang giao thức BLE NUS.`);
    }
    return this.sendCommand(cmd);
  }

  async sendPhoneGps(gpsPayload) {
    return this.sendCommand(formatPhoneGpsCommand(gpsPayload));
  }
}

export const bleHubService = new BleHubService();
export default bleHubService;
