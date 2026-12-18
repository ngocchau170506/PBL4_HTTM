import assert from "node:assert/strict";
import {
  BLE_NUS,
  decodeBase64,
  encodeBase64,
  formatPhoneGpsCommand,
  mapActionToBleCommand,
  parseBleLine,
} from "./src/services/bleHubService.js";
import {
  classifySafetyScore,
  normalizeBaseUrl,
  normalizeCalibration,
  normalizeDrowsyEscalation,
  normalizeLiveStatus,
  normalizeMonitoringMode,
  PI_LOCAL_ACTION_MAP,
  resolveMediaUrl,
  SERVER_HTTP_ACTIONS,
} from "./src/services/statusNormalizer.js";

// 1. URL normalization & media resolution
assert.equal(normalizeBaseUrl("192.168.1.100:5000/"), "http://192.168.1.100:5000");
assert.equal(
  normalizeBaseUrl("https://demo.trycloudflare.com/api/v1/"),
  "https://demo.trycloudflare.com",
);
assert.equal(
  resolveMediaUrl("http://192.168.1.100:5000", "/evidence/clip1.mp4"),
  "http://192.168.1.100:5000/evidence/clip1.mp4",
);

// 2. Safety score 3-tier classification (>65 / <=65 / <=20)
assert.equal(classifySafetyScore(95).tier, "GREEN_GOOD");
assert.equal(classifySafetyScore(65).tier, "YELLOW_WARN");
assert.equal(classifySafetyScore(20).tier, "RED_LOCKED");

// 3. Drowsy escalation states
const d0 = normalizeDrowsyEscalation({ strike_count: 0, threshold: 3 });
assert.equal(d0.needsEmergencyOverlay, false);
assert.equal(d0.badgeType, "safe");

const d3 = normalizeDrowsyEscalation({
  strike_count: 3,
  threshold: 3,
  state: "ALARM_LEVEL3",
  alarm_latched: true,
});
assert.equal(d3.needsEmergencyOverlay, true);
assert.equal(d3.isLevel3, true);

const dProb = normalizeDrowsyEscalation({
  strike_count: 0,
  state: "PROBATION",
  probation_remaining_s: 125,
});
assert.equal(dProb.isProbation, true);
assert.equal(dProb.badgeLabel, "KIỂM TRA LẠI 2:05");

const dRelapse = normalizeDrowsyEscalation({
  state: "RELAPSE_CONTINUOUS",
  relapse_active: true,
});
assert.equal(dRelapse.needsEmergencyOverlay, true);
assert.equal(dRelapse.isRelapse, true);

// 4. 3 Monitoring modes
assert.equal(normalizeMonitoringMode({ mode: "AUTO" }).mode, "AUTO");
assert.equal(
  normalizeMonitoringMode({ mode: "TEMP_PAUSE_30M", pause_remaining_s: 900 }).mode,
  "TEMP_PAUSE_30M",
);
assert.equal(
  normalizeMonitoringMode({ mode: "REST_SLEEP_OFF", auto_resume_speed_kmh: 15 }).mode,
  "REST_SLEEP_OFF",
);

// 5. Real MediaPipe 10s calibration progress
const cal = normalizeCalibration({
  state: "RUNNING",
  progress_s: 6.5,
  duration_s: 10,
});
assert.equal(cal.running, true);
assert.equal(cal.percent, 65);

// 6. Live status normalization for BOTH server_http and pi_local
const stServer = normalizeLiveStatus(
  {
    vehicle_id: "XE-01",
    vehicle_status: "ONLINE",
    camera: { fps: 14.5 },
    pi: { cpu_temp_c: 58.2 },
    mq135: { co2_ppm: 620 },
    esp: { connected: true, co2_level: 0 },
    gps: { is_valid: true, speed_kmh: 42.3, satellites: 8, lat: 16.06, lon: 108.21 },
    monitoring: { mode: "AUTO", presence: "DRIVER_PRESENT" },
    drowsy_escalation: { strike_count: 1, threshold: 3 },
    calibration: { locked: true, ear_closed_threshold: 0.24 },
  },
  "server_http",
);
assert.equal(stServer.connected, true);
assert.equal(stServer.driverPresent, true);
assert.equal(stServer.co2Ppm, 620);
assert.equal(stServer.gps.speedKmh, 42.3);
assert.equal(stServer.calibration.locked, true);

const stPi = normalizeLiveStatus(
  {
    ok: true,
    source: "pi_local",
    state: {
      vehicle_id: "XE-01",
      cpu_temp_c: 61,
      fps: 12,
      esp: { co2_ppm: 510 },
      gps: { fix: true, spd: 25, sats: 6 },
      monitoring: { mode: "REST_SLEEP_OFF", driver_present: false },
    },
  },
  "pi_local",
);
assert.equal(stPi.source, "pi_local");
assert.equal(stPi.driverPresent, false);
assert.equal(stPi.monitoring.mode, "REST_SLEEP_OFF");
assert.equal(stPi.cpuTempC, 61);

// 7. Action maps integrity
assert.equal(PI_LOCAL_ACTION_MAP.MUTE_ALERT, "MUTE");
assert.equal(PI_LOCAL_ACTION_MAP.DISMISS_DROWSY_ALARM, "DISMISS_DROWSY_ALARM");
assert.ok(SERVER_HTTP_ACTIONS.has("SOS"));
assert.ok(SERVER_HTTP_ACTIONS.has("MODE_REST_OFF"));

// 8. BLE NUS protocol parser, Base64 codec & action mapping
assert.equal(BLE_NUS.SERVICE_UUID, "6e400001-b5a3-f393-e0a9-e50e24dcca9e");
assert.equal(decodeBase64(encodeBase64("CALIBRATE\n")), "CALIBRATE\n");
assert.equal(mapActionToBleCommand("DISMISS_DROWSY_ALARM"), "DISMISS_ALARM");
assert.equal(mapActionToBleCommand("MODE_REST_OFF"), "MODE_SLEEP");
assert.equal(
  formatPhoneGpsCommand({ lat: 16.061234, lon: 108.212345, speedKmh: 32.5, accuracyM: 12, heading: 90 }),
  "PHGPS:16.061234,108.212345,32.5,12.0,90.0",
);
const bleAlert = parseBleLine("ALERT:DROWSY_LEVEL3|Eye_Closed 2.4s");
assert.equal(bleAlert.kind, "ALERT");
assert.equal(bleAlert.alertType, "DROWSY_LEVEL3");
assert.equal(bleAlert.isInfo, false);
const bleCalInfo = parseBleLine("ALERT:CALIB_DONE|locked");
assert.equal(bleCalInfo.isInfo, true);
const bleGps = parseBleLine('GPS:{"fix":true,"lat":16.06,"lon":108.21,"spd":30,"sats":8}');
assert.equal(bleGps.kind, "GPS");
assert.equal(bleGps.payload.sats, 8);

console.log("ALL 8 TEST GROUPS PASSED (piai-driver-app normalizer, BLE NUS & contracts).");
