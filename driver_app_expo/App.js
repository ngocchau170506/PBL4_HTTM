import * as Location from "expo-location";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, SafeAreaView, StatusBar, StyleSheet, View } from "react-native";
import { COLORS, DEFAULT_CONFIG } from "./mobileConfig";
import BottomTabBar from "./src/components/layout/BottomTabBar";
import ConnectionModal from "./src/components/layout/ConnectionModal";
import DriverHeader from "./src/components/layout/DriverHeader";
import AdminScreen from "./src/screens/Admin/AdminScreen";
import ProfileScreen from "./src/screens/Profile/ProfileScreen";
import ScoreScreen from "./src/screens/Score/ScoreScreen";
import DrowsyAlarmOverlay from "./src/screens/Trip/DrowsyAlarmOverlay";
import TripScreen from "./src/screens/Trip/TripScreen";
import ViolationsScreen from "./src/screens/Violations/ViolationsScreen";
import bleHubService from "./src/services/bleHubService";
import piAiApiService from "./src/services/piAiApiService";

export default function App() {
  const [activeTab, setActiveTab] = useState("TRIP");
  const [showConnectModal, setShowConnectModal] = useState(false);

  const [session, setSession] = useState(() => piAiApiService.getSession());
  const [bleState, setBleState] = useState(() => bleHubService.getState());
  const [liveStatus, setLiveStatus] = useState(null);
  const [scoreSummary, setScoreSummary] = useState(null);
  const [isResting, setIsResting] = useState(false);

  const [alarmMinimized, setAlarmMinimized] = useState(false);
  const [phoneGpsActive, setPhoneGpsActive] = useState(false);
  const [phoneGpsNote, setPhoneGpsNote] = useState("");
  const locationSubRef = useRef(null);

  const refreshLiveStatus = useCallback(async () => {
    try {
      const st = await piAiApiService.fetchLiveStatus();
      if (st) {
        setLiveStatus(st);
        if (!st?.drowsy?.needsEmergencyOverlay) {
          setAlarmMinimized(false);
        }
      }
      return st;
    } catch {
      return null;
    }
  }, []);

  const refreshScoreSummary = useCallback(async () => {
    try {
      const data = await piAiApiService.fetchScoreAndViolations();
      if (data) setScoreSummary(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  // Khởi tạo phiên đã lưu
  useEffect(() => {
    piAiApiService.init().then((s) => {
      setSession(s);
      if (s.isServerLoggedIn) {
        refreshLiveStatus();
        refreshScoreSummary();
      }
    });
  }, [refreshLiveStatus, refreshScoreSummary]);

  // Theo dõi sự kiện BLE từ ESP32 #2 (điều khiển độc lập + tự relay dữ liệu dự phòng lên Server qua 4G)
  useEffect(() => {
    const unsub = bleHubService.subscribe((evt, nextBle) => {
      setBleState(nextBle);
      setSession(piAiApiService.getSession());

      if (evt?.kind === "GPS" && evt.payload) {
        setLiveStatus((prev) => ({
          ...(prev || {}),
          connected: true,
          gps: {
            fix: Boolean(evt.payload.fix),
            lat: evt.payload.lat ?? null,
            lon: evt.payload.lon ?? null,
            speedKmh: Number(evt.payload.spd ?? 0),
            sats: Number(evt.payload.sats ?? 0),
          },
        }));
        piAiApiService.relayBlePacketToServer({ type: "BLE_GPS", gps: evt.payload }).catch(() => {});
      } else if (evt?.kind === "ALERT") {
        piAiApiService
          .relayBlePacketToServer({
            type: "BLE_ALERT",
            alert_type: evt.alertType,
            detail: evt.detail,
          })
          .catch(() => {});
        if (!evt.isInfo && (evt.alertType === "DROWSY_LEVEL3" || evt.alertType === "DROWSY_RELAPSE")) {
          setAlarmMinimized(false);
          setLiveStatus((prev) => ({
            ...(prev || {}),
            connected: true,
            drowsy: {
              ...(prev?.drowsy || {}),
              needsEmergencyOverlay: true,
              isLevel3: evt.alertType === "DROWSY_LEVEL3",
              isRelapse: evt.alertType === "DROWSY_RELAPSE",
              badgeLabel: evt.detail || evt.alertType,
            },
          }));
        }
      }
    });
    return unsub;
  }, []);

  // Polling trạng thái buồng lái từ Server mỗi 2.5s
  useEffect(() => {
    if (!session?.isServerLoggedIn) return;
    refreshLiveStatus();
    const timer = setInterval(() => {
      refreshLiveStatus();
    }, DEFAULT_CONFIG.POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [session?.isServerLoggedIn, session?.vehicleId, refreshLiveStatus]);

  // Làm mới điểm & vi phạm khi mở tab SCORE / VIOLATIONS
  useEffect(() => {
    if (
      session?.isServerLoggedIn &&
      (activeTab === "SCORE" || activeTab === "VIOLATIONS")
    ) {
      refreshScoreSummary();
    }
  }, [activeTab, session?.isServerLoggedIn, refreshScoreSummary]);

  // Dọn subscription GPS khi unmount
  useEffect(() => {
    return () => {
      if (locationSubRef.current) {
        locationSubRef.current.remove();
        locationSubRef.current = null;
      }
    };
  }, []);

  const handleLoginAccount = async (payload) => {
    const nextSession = await piAiApiService.loginWithAccount(payload);
    setSession(nextSession);
    if (!nextSession.isAdmin && activeTab === "ADMIN") {
      setActiveTab("TRIP");
    }
    await Promise.all([refreshLiveStatus(), refreshScoreSummary()]);
    return nextSession;
  };

  const handleScanBle = async (onDeviceFound) => {
    return bleHubService.scanForHubs(onDeviceFound);
  };

  const handleConnectBle = async (deviceId) => {
    const st = await bleHubService.connect(deviceId);
    setBleState(st);
    const nextSession = await piAiApiService.updateSettings({
      channel: session?.isServerLoggedIn ? session.channel : "ble",
    });
    setSession(nextSession);
  };

  const handleDisconnectBle = async () => {
    await bleHubService.disconnect();
    setBleState(bleHubService.getState());
    setSession(piAiApiService.getSession());
  };

  const handleSwitchChannel = async (channel) => {
    const nextSession = await piAiApiService.updateSettings({ channel });
    setSession(nextSession);
    if (channel === "server_http") {
      await refreshLiveStatus();
    }
  };

  const handleSelectVehicle = async (vehicleId) => {
    const nextSession = await piAiApiService.updateSettings({ vehicleId });
    setSession(nextSession);
    await Promise.all([refreshLiveStatus(), refreshScoreSummary()]);
    setActiveTab("TRIP");
  };

  const handleClearSession = async () => {
    const nextSession = await piAiApiService.clearSession();
    setSession(nextSession);
    setLiveStatus(null);
    setScoreSummary(null);
    if (activeTab === "ADMIN") setActiveTab("TRIP");
  };

  const handleCabinAction = async (action, detail = {}) => {
    const res = await piAiApiService.sendCabinAction(action, detail);
    await refreshLiveStatus();
    return res;
  };

  const handleToggleRestBreak = async () => {
    const nextRest = !isResting;
    const action = nextRest ? "REST_BREAK_START" : "REST_BREAK_END";
    try {
      await handleCabinAction(action, {
        reason: nextRest
          ? "Tài xế bắt đầu nghỉ giải lao"
          : "Tài xế kết thúc nghỉ",
      });
      setIsResting(nextRest);
    } catch (err) {
      Alert.alert("Lỗi thao tác nghỉ", err?.message || "Không thể gửi lệnh.");
    }
  };

  const handleSubmitDispute = async (payload) => {
    await piAiApiService.submitDispute(payload);
    await refreshScoreSummary();
    Alert.alert(
      "Đã gửi đơn khiếu nại",
      "Đơn khiếu nại đã được chuyển lên Admin để kiểm duyệt theo quy trình Four-Eyes.",
    );
  };

  const handleTogglePhoneGps = async () => {
    if (phoneGpsActive) {
      if (locationSubRef.current) {
        locationSubRef.current.remove();
        locationSubRef.current = null;
      }
      setPhoneGpsActive(false);
      setPhoneGpsNote("Đã tắt chia sẻ GPS điện thoại.");
      return;
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Chưa cấp quyền vị trí",
          "Vui lòng cấp quyền vị trí để chia sẻ GPS dự phòng.",
        );
        return;
      }

      setPhoneGpsActive(true);
      setPhoneGpsNote("Đang lấy tọa độ GPS điện thoại...");
      locationSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 3000,
          distanceInterval: 5,
        },
        (loc) => {
          const coords = loc?.coords;
          if (!coords) return;
          const speedKmh =
            coords.speed != null && coords.speed >= 0
              ? Number((coords.speed * 3.6).toFixed(1))
              : 0;
          piAiApiService
            .sendPhoneGps({
              lat: coords.latitude,
              lon: coords.longitude,
              speedKmh,
              accuracyM: coords.accuracy || 15,
              heading: coords.heading || 0,
            })
            .then(() => {
              setPhoneGpsNote(
                `Đang gửi GPS dự phòng: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)} (${speedKmh} km/h)`,
              );
            })
            .catch(() => {});
        },
      );
    } catch (err) {
      setPhoneGpsActive(false);
      Alert.alert(
        "Lỗi GPS điện thoại",
        err?.message || "Không thể bật chia sẻ vị trí.",
      );
    }
  };

  const violations = Array.isArray(scoreSummary?.violations)
    ? scoreSummary.violations
    : [];
  const safetyScore = scoreSummary?.current_score ?? 100;
  const driverName = session?.isAdmin
    ? session?.driverName || "Quản trị viên"
    : scoreSummary?.driver_name || session?.driverName || "Tài xế";
  const showEmergencyOverlay =
    Boolean(liveStatus?.drowsy?.needsEmergencyOverlay) && !alarmMinimized;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={COLORS.brandDark}
        translucent={false}
      />

      <View style={styles.mainWrap}>
        <DriverHeader
          driverName={driverName}
          vehicleId={session?.vehicleId || "XE-01"}
          safetyScore={safetyScore}
          session={session}
          liveStatus={liveStatus}
          bleState={bleState}
          onOpenConnect={() => setShowConnectModal(true)}
          onOpenProfile={() => setActiveTab("PROFILE")}
        />

        <View style={styles.content}>
          {activeTab === "TRIP" && (
            <TripScreen
              session={session}
              liveStatus={liveStatus}
              isResting={isResting}
              phoneGpsActive={phoneGpsActive}
              phoneGpsNote={phoneGpsNote}
              onOpenConnect={() => setShowConnectModal(true)}
              onRefresh={refreshLiveStatus}
              onCabinAction={handleCabinAction}
              onToggleRestBreak={handleToggleRestBreak}
              onTogglePhoneGps={handleTogglePhoneGps}
            />
          )}

          {activeTab === "SCORE" && (
            <ScoreScreen
              session={session}
              scoreSummary={scoreSummary}
              onRefresh={refreshScoreSummary}
              onOpenConnect={() => setShowConnectModal(true)}
            />
          )}

          {activeTab === "VIOLATIONS" && (
            <ViolationsScreen
              session={session}
              violations={violations}
              onRefresh={refreshScoreSummary}
              onSubmitDispute={handleSubmitDispute}
              onOpenConnect={() => setShowConnectModal(true)}
            />
          )}

          {activeTab === "ADMIN" && session?.isAdmin && (
            <AdminScreen
              session={session}
              onSelectVehicle={handleSelectVehicle}
            />
          )}

          {activeTab === "PROFILE" && (
            <ProfileScreen
              session={session}
              scoreSummary={scoreSummary}
              liveStatus={liveStatus}
              bleState={bleState}
              onOpenConnect={() => setShowConnectModal(true)}
              onClearSession={handleClearSession}
            />
          )}
        </View>

        <BottomTabBar
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          violationCount={violations.length}
          isAdmin={Boolean(session?.isAdmin)}
        />
      </View>

      <ConnectionModal
        visible={showConnectModal}
        session={session}
        bleState={bleState}
        onClose={() => setShowConnectModal(false)}
        onLoginAccount={handleLoginAccount}
        onScanBle={handleScanBle}
        onConnectBle={handleConnectBle}
        onDisconnectBle={handleDisconnectBle}
        onSwitchChannel={handleSwitchChannel}
        onClearSession={handleClearSession}
      />

      <DrowsyAlarmOverlay
        visible={showEmergencyOverlay}
        drowsy={liveStatus?.drowsy}
        onDismissAlarm={async () => {
          await handleCabinAction("DISMISS_DROWSY_ALARM", {
            alert_type: "DROWSY",
          });
          setAlarmMinimized(true);
        }}
        onMinimize={() => setAlarmMinimized(true)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.brandDark,
  },
  mainWrap: {
    flex: 1,
    backgroundColor: COLORS.brandDeep,
  },
  content: {
    flex: 1,
  },
});
