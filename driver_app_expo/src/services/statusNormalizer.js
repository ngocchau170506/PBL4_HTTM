// Pure state normalizers & helpers — shared by React Native UI and Node unit tests.

export const PI_LOCAL_ACTION_MAP = Object.freeze({
  MUTE_ALERT: "MUTE",
  DISMISS_DROWSY_ALARM: "DISMISS_DROWSY_ALARM",
  MODE_AUTO: "MODE_AUTO",
  MODE_PAUSE_30M: "MODE_PAUSE_30M",
  MODE_REST_OFF: "MODE_REST_OFF",
  CALIBRATE_LOCK: "CALIBRATE",
  REST_BREAK_START: "REST_BREAK_REQUEST",
  REST_BREAK_END: null,
  ACK_AWAKE: null,
  SOS: null,
});

export const SERVER_HTTP_ACTIONS = new Set([
  "MUTE_ALERT",
  "DISMISS_DROWSY_ALARM",
  "MODE_AUTO",
  "MODE_PAUSE_30M",
  "MODE_REST_OFF",
  "SOS",
  "ACK_AWAKE",
  "REST_BREAK_START",
  "REST_BREAK_END",
  "CALIBRATE_LOCK",
]);

export function normalizeBaseUrl(raw, fallback = "") {
  const s = String(raw || "").trim();
  if (!s) return fallback;
  const withProto = /^https?:\/\//i.test(s) ? s : `http://${s}`;
  return withProto.replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
}

export function resolveMediaUrl(baseUrl, rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const cleanBase = normalizeBaseUrl(baseUrl);
  if (!cleanBase) return trimmed;
  if (trimmed.startsWith("/")) return `${cleanBase}${trimmed}`;
  return `${cleanBase}/${trimmed}`;
}

export function classifySafetyScore(score) {
  const num = Number.isFinite(Number(score)) ? Number(score) : 100;
  if (num <= 20) {
    return {
      score: num,
      tier: "RED_LOCKED",
      badgeLabel: "BÁO ĐỘNG ĐỎ",
      badgeType: "danger",
      cardVariant: "danger",
      description:
        "Điểm ≤ 20: Tài khoản ở mức nguy hiểm, cần dừng nghỉ và liên hệ Điều phối viên.",
    };
  }
  if (num <= 65) {
    return {
      score: num,
      tier: "YELLOW_WARN",
      badgeLabel: "CẢNH CÁO VÀNG",
      badgeType: "warning",
      cardVariant: "warning",
      description:
        "Điểm ≤ 65: Mức cảnh cáo vàng. Cần chú ý tập trung lái xe để tránh bị khóa ca.",
    };
  }
  return {
    score: num,
    tier: "GREEN_GOOD",
    badgeLabel: "HOẠT ĐỘNG TỐT",
    badgeType: "safe",
    cardVariant: "active",
    description:
      "Điểm > 65: Tài xế đạt chuẩn an toàn cao. Đủ điều kiện nhận ca dài và ca đêm.",
  };
}

export function normalizeMonitoringMode(monitoring = {}) {
  const raw = String(monitoring?.mode || "AUTO").toUpperCase();
  if (raw.includes("PAUSE")) {
    const remSec = Number(monitoring?.pause_remaining_s || 0);
    const remMin = Math.max(0, Math.ceil(remSec / 60));
    return {
      mode: "TEMP_PAUSE_30M",
      label: "Tạm tắt 30p",
      detail:
        remMin > 0
          ? `Đang tắt cảnh báo vắng mặt (còn ~${remMin} phút). Nếu camera thấy người, cảnh báo vi phạm vẫn hoạt động.`
          : "Đang tắt cảnh báo vắng mặt trong 30 phút. Cảnh báo vi phạm vẫn hoạt động khi có người.",
      remainingSeconds: remSec,
    };
  }
  if (raw.includes("SLEEP") || raw.includes("REST")) {
    const resumeKmh = Number(monitoring?.auto_resume_speed_kmh || 15);
    return {
      mode: "REST_SLEEP_OFF",
      label: "Nghỉ / Ngủ trên xe",
      detail: `Đang tắt loa cảnh báo để nghỉ ngơi. Tự động bật lại AUTO khi xe chạy ≥ ${resumeKmh} km/h liên tục ≥ 3s.`,
      remainingSeconds: 0,
    };
  }
  return {
    mode: "AUTO",
    label: "Tự động (AUTO)",
    detail:
      "Pi tự nhận diện hiện diện tài xế; mất mặt quá ngưỡng sẽ báo vắng mặt và tự chuyển Tạm tắt 30p.",
    remainingSeconds: 0,
  };
}

export function normalizeDrowsyEscalation(drowsy = {}) {
  const count = Math.max(
    0,
    Number(drowsy?.strike_count ?? drowsy?.count ?? drowsy?.level ?? 0),
  );
  const limit = Math.max(2, Number(drowsy?.threshold ?? drowsy?.limit ?? 3));
  const state = String(drowsy?.state || "IDLE").toUpperCase();
  const isRelapse = state === "RELAPSE_CONTINUOUS" || Boolean(drowsy?.relapse_active);
  const isLevel3 =
    state === "ALARM_LEVEL3" ||
    state === "LEVEL3_LATCHED" ||
    Boolean(drowsy?.alarm_latched) ||
    Boolean(drowsy?.alarm_ringing) ||
    count >= limit;
  const isProbation =
    state === "PROBATION" ||
    state === "RECHECK" ||
    Number(drowsy?.probation_remaining_s || 0) > 0;
  const probationRemainingS = Math.max(
    0,
    Math.round(Number(drowsy?.probation_remaining_s || 0)),
  );

  let badgeLabel = `TỈNH TÁO ${count}/${limit}`;
  let badgeType = "safe";
  let title = "Đang theo dõi tỉnh táo";
  let detail = `Lần 1–${limit - 1} nhắc loa ESP32 #1; đủ ${limit} lần liên tiếp trong cửa sổ theo dõi sẽ khóa báo động.`;

  if (isRelapse) {
    badgeLabel = "TÁI PHẠM — BÁO ĐỘNG LIÊN TỤC";
    badgeType = "danger";
    title = "PHÁT HIỆN TÁI PHẠM BUỒN NGỦ!";
    detail =
      "Tài xế tiếp tục ngủ gục trong cửa sổ kiểm tra lại. Hãy dừng xe ở nơi an toàn ngay lập tức!";
  } else if (isLevel3) {
    badgeLabel = `BÁO ĐỘNG ${count}/${limit}`;
    badgeType = "danger";
    title = "BÁO ĐỘNG BUỒN NGỦ LẦN 3!";
    detail =
      "Loa ESP32 #1 đang kêu khóa báo động. Bấm Tắt loa bên dưới để tắt còi và mở cửa sổ kiểm tra lại 2–4 phút.";
  } else if (isProbation) {
    const mins = Math.floor(probationRemainingS / 60);
    const secs = String(probationRemainingS % 60).padStart(2, "0");
    badgeLabel = `KIỂM TRA LẠI ${mins}:${secs}`;
    badgeType = "warning";
    title = "Đang trong cửa sổ kiểm tra lại";
    detail =
      "Loa đã tắt. Nếu phát hiện buồn ngủ lại trong thời gian đếm ngược này, báo động liên tục sẽ kích hoạt.";
  } else if (count > 0) {
    badgeLabel = `CẢNH BÁO ${count}/${limit}`;
    badgeType = "warning";
    title = `Đã phát hiện buồn ngủ ${count}/${limit} lần`;
    detail = `Còn ${Math.max(1, limit - count)} lần nữa sẽ kích hoạt báo động khóa trên ESP32 #1.`;
  }

  return {
    count,
    limit,
    state,
    isLevel3,
    isRelapse,
    isProbation,
    probationRemainingS,
    needsEmergencyOverlay: isLevel3 || isRelapse,
    badgeLabel,
    badgeType,
    title,
    detail,
  };
}

export function normalizeCalibration(calibration = {}) {
  const state = String(calibration?.state || "IDLE").toUpperCase();
  const durationS = Number(calibration?.duration_s || 10);
  const progressS = Math.min(durationS, Math.max(0, Number(calibration?.progress_s || 0)));
  const locked = Boolean(calibration?.locked);
  const ear =
    calibration?.ear_closed_threshold != null &&
    Number.isFinite(Number(calibration.ear_closed_threshold))
      ? Number(calibration.ear_closed_threshold)
      : null;

  return {
    state,
    running: state === "RUNNING",
    locked,
    durationS,
    progressS,
    percent: durationS > 0 ? Math.min(100, Math.round((progressS / durationS) * 100)) : 0,
    earThreshold: ear,
    message:
      state === "RUNNING"
        ? `MediaPipe 478 đang thu thập mẫu (${progressS.toFixed(1)}s / ${durationS}s)...`
        : locked
          ? `Đã khóa ngưỡng cá nhân${ear !== null ? ` (EAR ≤ ${ear.toFixed(2)})` : ""} • YOLO đang giám sát.`
          : "Chưa khóa ngưỡng cá nhân. Bấm Hiệu chuẩn 10s để quét MediaPipe 478.",
  };
}

/**
 * Normalizes both server_http (/api/v1/phone/status) and pi_local (/api/app_status)
 * into a single predictable UI object.
 */
export function normalizeLiveStatus(raw, source = "server_http") {
  if (!raw || typeof raw !== "object") return null;

  if (source === "pi_local") {
    const st = raw.state || {};
    const driverState = st.driver_state || {};
    const monitoringRaw = st.monitoring || driverState.monitoring || {};
    const drowsyRaw = st.drowsy_escalation || driverState.drowsy_escalation || {};
    const calibRaw = st.calibration || driverState.calibration || {};
    const gpsRaw = st.gps || {};
    const espRaw = st.esp || {};
    const mqRaw = st.mq135 || {};
    const camRaw = st.camera || {};
    const piRaw = st.pi || { cpu_temp_c: st.cpu_temp_c, fps: st.fps };

    const presenceStr = String(monitoringRaw.presence || "").toUpperCase();
    const driverPresent =
      typeof monitoringRaw.driver_present === "boolean"
        ? monitoringRaw.driver_present
        : presenceStr === "DRIVER_PRESENT"
          ? true
          : presenceStr === "DRIVER_ABSENT" || presenceStr === "NO_DRIVER"
            ? false
            : typeof camRaw.face_detected === "boolean"
              ? camRaw.face_detected
              : null;
    return {
      source: "pi_local",
      connected: true,
      vehicleId: st.vehicle_id || raw.config?.vehicle_id || "XE-01",
      vehicleStatus: "ONLINE",
      driverPresent,
      cameraOk: driverState.alert_reason !== "NO_CAMERA",
      fps: camRaw.fps ?? piRaw.camera_fps ?? piRaw.fps ?? st.fps ?? null,
      cpuTempC: piRaw.cpu_temp_c ?? st.cpu_temp_c ?? null,
      co2Ppm: mqRaw.co2_ppm ?? espRaw.co2_ppm ?? st.co2_ppm ?? null,
      gps: {
        fix: Boolean(gpsRaw.is_valid ?? gpsRaw.fix),
        speedKmh: Number(gpsRaw.speed_kmh ?? gpsRaw.spd ?? 0),
        sats: Number(gpsRaw.satellites ?? gpsRaw.sats ?? 0),
        lat: gpsRaw.lat ?? null,
        lon: gpsRaw.lon ?? null,
      },
      drowsy: normalizeDrowsyEscalation(drowsyRaw),
      monitoring: normalizeMonitoringMode(monitoringRaw),
      calibration: normalizeCalibration(calibRaw),
      alertReason: driverState.alert_reason || null,
      updatedAt: Date.now(),
    };
  }

  // server_http (/api/v1/phone/status)
  const ds = raw.driver_state || {};
  const monitoringRaw = raw.monitoring || ds.monitoring || {};
  const drowsyRaw = raw.drowsy_escalation || ds.drowsy_escalation || {};
  const calibRaw = raw.calibration || ds.calibration || {};
  const gpsRaw = raw.gps || {};
  const espRaw = raw.esp || {};
  const mqRaw = raw.mq135 || {};
  const piRaw = raw.pi || {};
  const camRaw = raw.camera || {};

  const presenceStr = String(monitoringRaw.presence || "").toUpperCase();
  const driverPresent =
    typeof monitoringRaw.driver_present === "boolean"
      ? monitoringRaw.driver_present
      : presenceStr === "DRIVER_PRESENT"
        ? true
        : presenceStr === "DRIVER_ABSENT"
          ? false
          : typeof camRaw.face_detected === "boolean"
            ? camRaw.face_detected
            : null;
  const online = String(raw.vehicle_status || "").toUpperCase() !== "OFFLINE";

  return {
    source: "server_http",
    connected: online,
    vehicleId: raw.vehicle_id || "XE-01",
    vehicleStatus: raw.vehicle_status || "OFFLINE",
    driverPresent,
    cameraOk: ds.alert_reason !== "NO_CAMERA",
    fps: camRaw.fps ?? piRaw.camera_fps ?? piRaw.fps ?? null,
    cpuTempC: piRaw.cpu_temp_c ?? null,
    co2Ppm: mqRaw.co2_ppm ?? espRaw.co2_ppm ?? raw.co2_ppm ?? null,
    gps: {
      fix: Boolean(gpsRaw.is_valid ?? gpsRaw.fix),
      speedKmh: Number(gpsRaw.speed_kmh ?? gpsRaw.spd ?? 0),
      sats: Number(gpsRaw.satellites ?? gpsRaw.sats ?? 0),
      lat: gpsRaw.lat ?? null,
      lon: gpsRaw.lon ?? null,
    },
    drowsy: normalizeDrowsyEscalation(drowsyRaw),
    monitoring: normalizeMonitoringMode(monitoringRaw),
    calibration: normalizeCalibration(calibRaw),
    alertReason: ds.alert_reason || null,
    updatedAt: Date.now(),
  };
}

export function formatTimestampVN(ts) {
  if (!ts) return "Chưa rõ";
  try {
    const ms = Number(ts) < 1e12 ? Number(ts) * 1000 : Number(ts);
    const d = Number.isFinite(ms) ? new Date(ms) : new Date(ts);
    if (isNaN(d.getTime())) return String(ts);
    const datePart = d.toLocaleDateString("vi-VN");
    const timePart = d.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${datePart} • ${timePart}`;
  } catch {
    return String(ts);
  }
}
