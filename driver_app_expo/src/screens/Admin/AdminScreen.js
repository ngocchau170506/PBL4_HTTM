import {
  Camera,
  CheckCircle2,
  Cpu,
  ExternalLink,
  RefreshCw,
  Send,
  Shield,
  Truck,
  XCircle,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { COLORS } from "../../../mobileConfig";
import AppButton from "../../components/common/AppButton";
import AppCard from "../../components/common/AppCard";
import StatusBadge from "../../components/common/StatusBadge";
import piAiApiService from "../../services/piAiApiService";

export default function AdminScreen({
  session,
  onSelectVehicle,
}) {
  const [vehicles, setVehicles] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [cmdBusy, setCmdBusy] = useState("");

  const loadAdminData = useCallback(async () => {
    if (!session?.isAdmin || !session?.serverToken) return;
    setBusy(true);
    try {
      const [vList, dList] = await Promise.all([
        piAiApiService.fetchAdminVehicles(),
        piAiApiService.fetchAdminDisputes(),
      ]);
      setVehicles(Array.isArray(vList) ? vList : []);
      setDisputes(Array.isArray(dList) ? dList : []);
    } catch (err) {
      Alert.alert("Lỗi tải dữ liệu Quản trị", err?.message || "Không kết nối được Server.");
    } finally {
      setBusy(false);
    }
  }, [session?.isAdmin, session?.serverToken]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleOpenLiveCamera = async (vehicle) => {
    const streamUrl = vehicle?.stream_url;
    if (!streamUrl) {
      Alert.alert(
        "Chưa có luồng Camera",
        `Xe ${vehicle?.vehicle_id || ""} chưa gửi địa chỉ stream (/stream) lên Server.`,
      );
      return;
    }
    try {
      await Linking.openURL(streamUrl);
    } catch {
      Alert.alert("Không thể mở luồng Camera", streamUrl);
    }
  };

  const handleQuickCommand = async (vehicleId, cmd) => {
    setCmdBusy(`${vehicleId}:${cmd}`);
    try {
      await piAiApiService.sendAdminCommand(vehicleId, cmd);
      Alert.alert("Đã xếp hàng lệnh", `Đã gửi lệnh ${cmd} xuống xe ${vehicleId} qua Server.`);
    } catch (err) {
      Alert.alert("Gửi lệnh thất bại", err?.message || "Vui lòng thử lại.");
    } finally {
      setCmdBusy("");
    }
  };

  const handleResolveDispute = async (disputeId, decision) => {
    const label = decision === "APPROVED" ? "Chấp nhận (hoàn điểm)" : "Từ chối";
    Alert.alert(
      "Xác nhận duyệt khiếu nại",
      `Bạn muốn ${label} đơn khiếu nại #${disputeId}?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Xác nhận",
          onPress: async () => {
            try {
              await piAiApiService.resolveAdminDispute(
                disputeId,
                decision,
                `Duyệt từ Expo Admin (${session?.username || "admin"})`,
              );
              await loadAdminData();
              Alert.alert("Hoàn tất", `Đã ${label} đơn khiếu nại.`);
            } catch (err) {
              Alert.alert("Lỗi duyệt đơn", err?.message || "Không thể xử lý.");
            }
          },
        },
      ],
    );
  };

  const pendingDisputes = disputes.filter(
    (d) => String(d?.status || "").toUpperCase() === "PENDING",
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <AppCard variant="active">
        <View style={styles.rowBetween}>
          <View style={styles.titleRow}>
            <Shield size={18} color={COLORS.brandBlueSky} />
            <Text style={styles.title}>Bảng Quản trị (Expo Admin)</Text>
          </View>
          <TouchableOpacity onPress={loadAdminData} style={styles.refreshBtn}>
            <RefreshCw size={15} color={COLORS.textPrimary} />
            <Text style={styles.refreshText}>{busy ? "Đang tải..." : "Làm mới"}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.sub}>
          Quản lý hạm đội, mở Live Camera, gửi lệnh xuống Pi 4 và duyệt khiếu nại trực tiếp trên luồng Expo ⇄ Server ⇄ Pi (không cần Web App).
        </Text>
      </AppCard>

      {/* Danh sách xe & phần cứng */}
      <AppCard>
        <View style={styles.titleRow}>
          <Truck size={18} color={COLORS.alertSafe} />
          <Text style={styles.sectionTitle}>
            Xe &amp; Thiết bị kết nối ({vehicles.length})
          </Text>
        </View>

        {vehicles.length === 0 ? (
          <Text style={styles.emptyText}>
            Chưa có xe nào gửi telemetry về Server.
          </Text>
        ) : (
          vehicles.map((v) => {
            const vid = v.vehicle_id || "XE-01";
            const isSelected = vid === session?.vehicleId;
            const isOnline = String(v.status || "").toUpperCase() === "ONLINE";
            let telem = {};
            try {
              telem =
                typeof v.last_telemetry_json === "string"
                  ? JSON.parse(v.last_telemetry_json)
                  : v.last_telemetry_json || {};
            } catch {
              telem = {};
            }
            const co2Val = v.co2_ppm ?? telem?.mq135?.co2_ppm ?? telem?.esp?.co2_ppm;
            const piTempVal = v.pi_cpu_temp_c ?? telem?.pi?.cpu_temp_c;
            const speedVal = v.gps_speed_kmh ?? telem?.gps?.speed_kmh;
            return (
              <View key={vid} style={styles.vehicleCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.vehicleName}>{vid}</Text>
                  <StatusBadge
                    label={isOnline ? "ONLINE" : v.status || "OFFLINE"}
                    type={isOnline ? "safe" : "warning"}
                  />
                </View>
                <Text style={styles.metaText}>
                  Tài xế: {v.current_driver_name || v.current_driver_id || "--"} • Tốc độ:{" "}
                  {speedVal != null ? `${Number(speedVal).toFixed(1)} km/h` : "--"}
                </Text>
                <Text style={styles.metaText}>
                  CO2: {co2Val != null ? `${Math.round(co2Val)} ppm` : "--"} • Nhiệt Pi:{" "}
                  {piTempVal != null ? `${Number(piTempVal).toFixed(1)}°C` : "--"}
                </Text>
                <Text style={styles.metaText}>
                  BLE Điện thoại: {v.bt_phone_connected ? "Đã nối" : "Chưa nối"} • Stream:{" "}
                  {v.stream_url ? "Sẵn sàng" : "Chưa bật"}
                </Text>

                <View style={styles.btnRow}>
                  <TouchableOpacity
                    style={[
                      styles.smallBtn,
                      isSelected && styles.smallBtnActive,
                    ]}
                    onPress={() => onSelectVehicle && onSelectVehicle(vid)}
                  >
                    <Cpu size={13} color={COLORS.textPrimary} />
                    <Text style={styles.smallBtnText}>
                      {isSelected ? "Đang theo dõi" : "Chọn xe"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.smallBtn}
                    onPress={() => handleOpenLiveCamera(v)}
                  >
                    <Camera size={13} color={COLORS.brandBlueSky} />
                    <Text style={styles.smallBtnText}>Live Cam</Text>
                    <ExternalLink size={11} color={COLORS.textMuted} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.smallBtn}
                    disabled={Boolean(cmdBusy)}
                    onPress={() => handleQuickCommand(vid, "CALIBRATE")}
                  >
                    <Send size={13} color={COLORS.alertSafe} />
                    <Text style={styles.smallBtnText}>Cân chỉnh</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.smallBtn}
                    disabled={Boolean(cmdBusy)}
                    onPress={() => handleQuickCommand(vid, "MUTE")}
                  >
                    <Text style={styles.smallBtnText}>Tắt còi</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </AppCard>

      {/* Duyệt khiếu nại */}
      <AppCard>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>
            Đơn Khiếu nại chờ duyệt ({pendingDisputes.length})
          </Text>
          <StatusBadge
            label={pendingDisputes.length > 0 ? "CẦN DUYỆT" : "SẠCH"}
            type={pendingDisputes.length > 0 ? "warning" : "safe"}
          />
        </View>

        {pendingDisputes.length === 0 ? (
          <Text style={styles.emptyText}>
            Không có đơn khiếu nại nào đang chờ xử lý.
          </Text>
        ) : (
          pendingDisputes.map((d) => (
            <View key={d.dispute_id} style={styles.disputeCard}>
              <Text style={styles.vehicleName}>
                {d.vehicle_id} • {d.reason_code}
              </Text>
              <Text style={styles.metaText}>
                Mã vi phạm: {d.violation_event_id}
              </Text>
              {d.explanation ? (
                <Text style={styles.explainText}>{d.explanation}</Text>
              ) : null}
              <View style={styles.actionRow}>
                <AppButton
                  title="Chấp nhận"
                  icon={CheckCircle2}
                  variant="secondary"
                  onPress={() => handleResolveDispute(d.dispute_id, "APPROVED")}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Từ chối"
                  icon={XCircle}
                  variant="danger"
                  onPress={() => handleResolveDispute(d.dispute_id, "REJECTED")}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ))
        )}
      </AppCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.brandDeep,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: "900",
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: "800",
  },
  sub: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.brandPrimary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  refreshText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  emptyText: {
    color: COLORS.textSubtle,
    fontSize: 13,
    marginTop: 8,
  },
  vehicleCard: {
    backgroundColor: COLORS.brandDark,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.brandBorderDark,
    padding: 12,
    marginTop: 10,
    gap: 6,
  },
  vehicleName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: "800",
  },
  metaText: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  btnRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 6,
  },
  smallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.brandSurface,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  smallBtnActive: {
    backgroundColor: COLORS.brandPrimary,
    borderColor: COLORS.brandPrimary,
  },
  smallBtnText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  disputeCard: {
    backgroundColor: COLORS.brandDark,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.brandBorderDark,
    padding: 12,
    marginTop: 10,
    gap: 6,
  },
  explainText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6,
  },
});
