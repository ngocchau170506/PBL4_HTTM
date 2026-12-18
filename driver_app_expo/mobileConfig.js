import { Platform } from "react-native";

export const DEFAULT_CONFIG = {
  SERVER_URL:
    Platform.OS === "web" ? "http://localhost:5000" : "http://192.168.1.98:5000",
  PI_URL:
    Platform.OS === "web" ? "http://localhost:8080" : "http://192.168.1.82:8080",
  VEHICLE_ID: "XE-01",
  TIMEOUT_MS: 10000,
  POLL_INTERVAL_MS: 2500,
};

// Palette đồng bộ 100% với khung mẫu fleetguard-driver-app
export const COLORS = {
  brandDeep: "#090d16",
  brandDark: "#0f172a",
  brandSurface: "#1e293b",
  brandSurfaceElevated: "#334155",
  brandPrimary: "#3b82f6",
  brandPrimaryDark: "#1d4ed8",
  brandBlueNight: "#1e3a8a",
  brandBlueSky: "#60a5fa",
  brandBlueLight: "#bae6fd",
  brandBorder: "#475569",
  brandBorderDark: "#334155",
  textPrimary: "#ffffff",
  textSecondary: "#f1f5f9",
  textMuted: "#cbd5e1",
  textSubtle: "#94a3b8",
  alertDanger: "#f87171",
  alertDangerBg: "rgba(127, 29, 29, 0.45)",
  alertWarning: "#fbbf24",
  alertWarningBg: "rgba(120, 53, 15, 0.45)",
  alertSafe: "#34d399",
  alertSafeBg: "rgba(6, 78, 59, 0.45)",
};

export const DISPUTE_REASONS = [
  { code: "FALSE_DETECTION", label: "AI nhận diện nhầm hành vi" },
  { code: "SENSOR_ERROR", label: "Nhiễu cảm biến MQ-135 / GPS" },
  { code: "NOT_ME", label: "Đã đổi tài nhưng chưa kịp cập nhật" },
  { code: "OTHER", label: "Lý do khác" },
];

export const ALERT_TYPE_LABELS = {
  DROWSY: "Buồn ngủ (Nhắm mắt)",
  DROWSY_ALERT: "Buồn ngủ (Nhắm mắt)",
  EYE_CLOSED: "Nhắm mắt lâu",
  MICROSLEEP: "Ngủ gật (Microsleep)",
  YAWNING: "Ngáp mệt mỏi",
  YAWNING_ALERT: "Ngáp mệt mỏi",
  YAWNING_FATIGUE: "Ngáp mệt mỏi",
  PHONE: "Sử dụng điện thoại",
  PHONE_DISTRACTION: "Sử dụng điện thoại",
  SMOKING: "Hút thuốc trên xe",
  DISTRACTED: "Mất tập trung nhìn đường",
  DISTRACTED_ALERT: "Mất tập trung nhìn đường",
  CO2_CRIT: "CO2 / Khí cabin cao",
  HIGH_CO2: "CO2 / Khí cabin cao",
  TAMPER: "Che / Rút cáp thiết bị",
  DEVICE_TAMPERING: "Che / Rút cáp thiết bị",
  DRIVER_ABSENT: "Vắng mặt tài xế",
  SOS_PRESSED: "Báo động khẩn cấp SOS",
};

export const MONITORING_MODE_ITEMS = [
  {
    key: "AUTO",
    action: "MODE_AUTO",
    label: "Tự động",
    sub: "Mặc định",
  },
  {
    key: "TEMP_PAUSE_30M",
    action: "MODE_PAUSE_30M",
    label: "Tạm tắt 30p",
    sub: "Tắt báo vắng mặt",
  },
  {
    key: "REST_SLEEP_OFF",
    action: "MODE_REST_OFF",
    label: "Nghỉ / Ngủ",
    sub: "≥15 km/h tự bật",
  },
];
