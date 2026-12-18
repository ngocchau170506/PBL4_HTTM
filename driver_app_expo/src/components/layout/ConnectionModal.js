import {
  Bluetooth,
  BluetoothConnected,
  CheckCircle2,
  LogIn,
  Radio,
  Server,
  Trash2,
  X,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { COLORS } from "../../../mobileConfig";
import AppButton from "../common/AppButton";
import StatusBadge from "../common/StatusBadge";

export default function ConnectionModal({
  visible,
  session,
  bleState,
  onClose,
  onLoginAccount,
  onScanBle,
  onConnectBle,
  onDisconnectBle,
  onSwitchChannel,
  onClearSession,
}) {
  const [tab, setTab] = useState(
    session?.channel === "ble" ? "ble" : "server_http",
  );
  const [serverUrl, setServerUrl] = useState(session?.serverUrl || "");
  const [username, setUsername] = useState(session?.username || "driver");
  const [password, setPassword] = useState("");
  const [vehicleId, setVehicleId] = useState(session?.vehicleId || "XE-01");
  const [busy, setBusy] = useState(false);
  const [bleDevices, setBleDevices] = useState([]);

  useEffect(() => {
    if (!visible) return;
    setTab(session?.channel === "ble" ? "ble" : "server_http");
    setServerUrl(session?.serverUrl || "");
    setUsername(session?.username || "driver");
    setVehicleId(session?.vehicleId || "XE-01");
  }, [visible, session]);

  const handleLogin = async () => {
    setBusy(true);
    try {
      const next = await onLoginAccount({
        serverUrl,
        username,
        password,
        vehicleId,
      });
      setPassword("");
      Alert.alert(
        "Đăng nhập thành công",
        `Xin chào ${next?.driverName || username} (${next?.isAdmin ? "Quản trị" : "Tài xế"}) — Xe ${next?.vehicleId || vehicleId}.`,
      );
      onClose();
    } catch (err) {
      Alert.alert(
        "Không thể đăng nhập",
        err?.message || "Kiểm tra lại địa chỉ Server, tài khoản hoặc mật khẩu.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleScanBle = async () => {
    setBusy(true);
    setBleDevices([]);
    try {
      const found = await onScanBle((dev) => {
        setBleDevices((prev) =>
          prev.some((x) => x.id === dev.id) ? prev : [...prev, dev],
        );
      });
      if (Array.isArray(found) && found.length === 0) {
        Alert.alert(
          "Không thấy ESP32 #2",
          "Đảm bảo mạch ESP32 #2 (PI_AI_HUB_*) đã cấp nguồn và Bluetooth điện thoại đang bật.",
        );
      }
    } catch (err) {
      Alert.alert("BLE chưa sẵn sàng", err?.message || "Không thể quét BLE.");
    } finally {
      setBusy(false);
    }
  };

  const handleConnectBleDevice = async (deviceId) => {
    setBusy(true);
    try {
      await onConnectBle(deviceId);
      Alert.alert("Đã nối BLE ESP32 #2", "Kênh dự phòng BLE đã sẵn sàng.");
      onClose();
    } catch (err) {
      Alert.alert("Lỗi kết nối BLE", err?.message || "Không thể ghép BLE.");
    } finally {
      setBusy(false);
    }
  };

  const nativeBleOk = Boolean(bleState?.nativeSupported);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalBox}>
          <View style={styles.header}>
            <Text style={styles.title}>Đăng nhập &amp; Kênh Dự phòng BLE</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          {/* 2 Tab duy nhất: Server (chính) + BLE ESP32 #2 (dự phòng) */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              onPress={() => setTab("server_http")}
              style={[
                styles.segBtn,
                tab === "server_http" && styles.segBtnActive,
              ]}
            >
              <Server
                size={15}
                color={
                  tab === "server_http" ? COLORS.textPrimary : COLORS.textMuted
                }
              />
              <Text
                style={[
                  styles.segText,
                  tab === "server_http" && styles.segTextActive,
                ]}
              >
                Tài khoản Server
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setTab("ble")}
              style={[styles.segBtn, tab === "ble" && styles.segBtnActive]}
            >
              <Bluetooth
                size={15}
                color={tab === "ble" ? COLORS.textPrimary : COLORS.textMuted}
              />
              <Text
                style={[styles.segText, tab === "ble" && styles.segTextActive]}
              >
                BLE ESP32 #2
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ maxHeight: 440 }}
            keyboardShouldPersistTaps="handled"
          >
            {tab === "server_http" && (
              <View style={styles.pane}>
                <View style={styles.statusLine}>
                  <Text style={styles.paneDesc}>
                    Luồng chuẩn Expo ⇄ Server ⇄ Pi. Đăng nhập trực tiếp bằng tài
                    khoản (không cần OTP hay Web App).
                  </Text>
                  <StatusBadge
                    label={
                      session?.isServerLoggedIn
                        ? session?.isAdmin
                          ? "ADMIN"
                          : "ĐÃ ĐĂNG NHẬP"
                        : "CHƯA ĐĂNG NHẬP"
                    }
                    type={session?.isServerLoggedIn ? "safe" : "warning"}
                  />
                </View>

                <Text style={styles.label}>Địa chỉ Server (:5000)</Text>
                <TextInput
                  value={serverUrl}
                  onChangeText={setServerUrl}
                  placeholder="http://192.168.1.100:5000"
                  placeholderTextColor={COLORS.textSubtle}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />

                <View style={styles.row2}>
                  <View style={{ flex: 1.2 }}>
                    <Text style={styles.label}>Tên đăng nhập *</Text>
                    <TextInput
                      value={username}
                      onChangeText={setUsername}
                      placeholder="driver hoặc admin"
                      placeholderTextColor={COLORS.textSubtle}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 0.9 }}>
                    <Text style={styles.label}>Mã xe *</Text>
                    <TextInput
                      value={vehicleId}
                      onChangeText={setVehicleId}
                      placeholder="XE-01"
                      placeholderTextColor={COLORS.textSubtle}
                      autoCapitalize="characters"
                      style={styles.input}
                    />
                  </View>
                </View>

                <Text style={styles.label}>Mật khẩu *</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Nhập mật khẩu tài khoản..."
                  placeholderTextColor={COLORS.textSubtle}
                  secureTextEntry
                  autoCapitalize="none"
                  style={styles.input}
                />

                <Text style={styles.hintText}>
                  Tài khoản mặc định: driver / driver123 (Tài xế) hoặc admin /
                  admin123 (Quản trị + Live Cam).
                </Text>

                <AppButton
                  title="Đăng nhập & Kết nối Server"
                  icon={LogIn}
                  isLoading={busy}
                  onPress={handleLogin}
                  style={{ marginTop: 6 }}
                />

                {session?.isServerLoggedIn &&
                  session?.channel !== "server_http" && (
                    <AppButton
                      title="Chuyển về kênh chính Server"
                      icon={CheckCircle2}
                      variant="secondary"
                      onPress={() => {
                        onSwitchChannel("server_http");
                        onClose();
                      }}
                      style={{ marginTop: 8 }}
                    />
                  )}
              </View>
            )}

            {tab === "ble" && (
              <View style={styles.pane}>
                <View style={styles.bleInfoBox}>
                  <View style={styles.statusLine}>
                    <View style={styles.bleTitleRow}>
                      {bleState?.connected ? (
                        <BluetoothConnected size={20} color={COLORS.alertSafe} />
                      ) : (
                        <Bluetooth size={20} color={COLORS.brandBlueSky} />
                      )}
                      <Text style={styles.bleTitle}>
                        ESP32 #2 (PI_AI_HUB_*)
                      </Text>
                    </View>
                    <StatusBadge
                      label={
                        bleState?.connected
                          ? "ĐÃ NỐI BLE"
                          : nativeBleOk
                            ? "SẴN SÀNG"
                            : "EXPO GO"
                      }
                      type={
                        bleState?.connected
                          ? "safe"
                          : nativeBleOk
                            ? "info"
                            : "warning"
                      }
                    />
                  </View>

                  <Text style={styles.bleDesc}>
                    Kênh BLE dự phòng giúp điều khiển Pi 4 độc lập khi mất Wi-Fi
                    và tự chuyển tiếp cảnh báo/GPS lên Server qua 4G điện thoại.
                  </Text>

                  {!nativeBleOk ? (
                    <Text style={styles.bleWarn}>
                      Đang chạy trên vỏ Expo Go nên chưa có driver Bluetooth
                      native. Để chạy BLE thật (không cần tải app thứ 3), cài
                      bản APK / Expo Development Build của chính app PI_AI
                      Driver.
                    </Text>
                  ) : null}

                  {bleState?.connected ? (
                    <View style={{ gap: 8, marginTop: 6 }}>
                      <Text style={styles.bleConnectedText}>
                        Đang nối: {bleState.deviceName}
                        {bleState.lastLine ? `\nTin cuối: ${bleState.lastLine}` : ""}
                      </Text>
                      <AppButton
                        title="Ngắt kết nối BLE"
                        variant="danger"
                        onPress={onDisconnectBle}
                      />
                    </View>
                  ) : (
                    <AppButton
                      title={
                        bleState?.scanning
                          ? "Đang quét PI_AI_HUB_..."
                          : "Quét thiết bị BLE ESP32 #2"
                      }
                      icon={Radio}
                      isLoading={busy || Boolean(bleState?.scanning)}
                      onPress={handleScanBle}
                      style={{ marginTop: 6 }}
                    />
                  )}

                  {bleDevices.length > 0 && (
                    <View style={{ gap: 6, marginTop: 8 }}>
                      {bleDevices.map((dev) => (
                        <TouchableOpacity
                          key={dev.id}
                          style={styles.bleDeviceRow}
                          onPress={() => handleConnectBleDevice(dev.id)}
                        >
                          <Text style={styles.bleDeviceName}>{dev.name}</Text>
                          <Text style={styles.bleDeviceRssi}>
                            {dev.rssi != null ? `${dev.rssi} dBm` : "Ghép"}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            )}

            {session?.isServerLoggedIn && (
              <TouchableOpacity
                onPress={() => {
                  onClearSession();
                  Alert.alert(
                    "Đã đăng xuất",
                    "Đã xóa phiên đăng nhập trên thiết bị.",
                  );
                }}
                style={styles.clearBtn}
              >
                <Trash2 size={14} color={COLORS.alertDanger} />
                <Text style={styles.clearText}>Đăng xuất &amp; xóa phiên</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.82)",
    justifyContent: "flex-end",
  },
  modalBox: {
    backgroundColor: COLORS.brandSurface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
    padding: 20,
    paddingBottom: 28,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  closeBtn: {
    padding: 4,
  },
  tabRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  segBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.brandDark,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
  },
  segBtnActive: {
    backgroundColor: COLORS.brandPrimary,
    borderColor: COLORS.brandPrimary,
  },
  segText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "700",
  },
  segTextActive: {
    color: COLORS.textPrimary,
  },
  pane: {
    gap: 8,
  },
  statusLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 4,
  },
  paneDesc: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  input: {
    backgroundColor: COLORS.brandDark,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  row2: {
    flexDirection: "row",
    gap: 10,
  },
  hintText: {
    color: COLORS.textSubtle,
    fontSize: 11,
    lineHeight: 16,
  },
  bleInfoBox: {
    backgroundColor: COLORS.brandDark,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.brandBorderDark,
    padding: 14,
    gap: 8,
  },
  bleTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bleTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
  bleDesc: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  bleWarn: {
    color: COLORS.alertWarning,
    fontSize: 12,
    lineHeight: 18,
  },
  bleConnectedText: {
    color: COLORS.alertSafe,
    fontSize: 12,
    lineHeight: 18,
  },
  bleDeviceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.brandSurface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bleDeviceName: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  bleDeviceRssi: {
    color: COLORS.brandBlueSky,
    fontSize: 12,
    fontWeight: "700",
  },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
    paddingVertical: 10,
  },
  clearText: {
    color: COLORS.alertDanger,
    fontSize: 12,
    fontWeight: "700",
  },
});
