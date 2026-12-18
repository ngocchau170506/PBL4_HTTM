import {
  Eye,
  EyeOff,
  Gauge,
  Link2,
  MapPin,
  Satellite,
  Truck,
  Wind,
} from "lucide-react-native";
import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../../mobileConfig";
import AppButton from "../../components/common/AppButton";
import AppCard from "../../components/common/AppCard";
import StatusBadge from "../../components/common/StatusBadge";
import CabinControlCard from "./CabinControlCard";
import CalibrationModal from "./CalibrationModal";

export default function TripScreen({
  session,
  liveStatus,
  isResting,
  phoneGpsActive,
  phoneGpsNote,
  onOpenConnect,
  onRefresh,
  onCabinAction,
  onToggleRestBreak,
  onTogglePhoneGps,
}) {
  const [showCalibModal, setShowCalibModal] = useState(false);

  const isReady = Boolean(session?.isReady);
  const speedKmh = liveStatus?.gps?.speedKmh ?? 0;
  const sats = liveStatus?.gps?.sats ?? 0;
  const gpsFix = Boolean(liveStatus?.gps?.fix);
  const co2Ppm = liveStatus?.co2Ppm;
  const presence = liveStatus?.driverPresent;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 28 }}
    >
      {/* Thẻ nhắc đăng nhập nếu chưa kết nối Server hoặc BLE */}
      {!isReady && (
        <AppCard variant="warning">
          <View style={styles.rowBetween}>
            <Text style={styles.warnTitle}>Chưa kết nối thiết bị xe</Text>
            <StatusBadge label="CHƯA NỐI" type="warning" />
          </View>
          <Text style={styles.warnBody}>
            Chạm nút bên dưới để đăng nhập trực tiếp tài khoản Server (Expo ⇄ Server ⇄ Pi) hoặc nối kênh BLE dự phòng ESP32 #2.
          </Text>
          <AppButton
            title="Đăng nhập / Kết nối BLE"
            icon={Link2}
            onPress={onOpenConnect}
            style={{ marginTop: 10 }}
          />
        </AppCard>
      )}

      {/* Thẻ Trạng thái Xe & Hiện diện Camera */}
      <AppCard variant="active">
        <View style={styles.rowBetween}>
          <View style={styles.vehicleRow}>
            <Truck size={20} color={COLORS.brandBlueSky} />
            <Text style={styles.plateText}>{session?.vehicleId || "XE-01"}</Text>
          </View>
          <StatusBadge
            label={
              !isReady
                ? "CHỜ KẾT NỐI"
                : liveStatus?.connected
                  ? isResting
                    ? "ĐANG NGHỈ GIẢI LAO"
                    : "ĐANG GIÁM SÁT"
                  : "XE OFFLINE"
            }
            type={
              !isReady
                ? "info"
                : liveStatus?.connected
                  ? isResting
                    ? "warning"
                    : "safe"
                  : "danger"
            }
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.presenceRow}>
          {presence === false ? (
            <EyeOff size={16} color={COLORS.alertWarning} />
          ) : (
            <Eye size={16} color={COLORS.alertSafe} />
          )}
          <Text style={styles.presenceText}>
            Camera buồng lái:{" "}
            <Text style={styles.boldText}>
              {presence === true
                ? "Thấy tài xế"
                : presence === false
                  ? "Không thấy người"
                  : liveStatus?.cameraOk === false
                    ? "Mất tín hiệu camera"
                    : "Đang chờ dữ liệu..."}
            </Text>
          </Text>
        </View>
      </AppCard>

      {/* Thẻ Điều khiển Buồng lái IoT (3 nấc buồn ngủ + 3 chế độ + Tắt còi 30s + SOS) */}
      <CabinControlCard
        liveStatus={liveStatus}
        isReady={isReady}
        isResting={isResting}
        onRefresh={onRefresh}
        onCabinAction={onCabinAction}
        onOpenCalibration={() => setShowCalibModal(true)}
        onToggleRestBreak={onToggleRestBreak}
      />

      {/* Thẻ Chỉ số Cảm biến & GPS Buồng lái */}
      <AppCard>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Chỉ số Buồng lái &amp; GPS</Text>
          <StatusBadge
            label={gpsFix ? `GPS FIX (${sats} vệ tinh)` : "NO GPS FIX"}
            type={gpsFix ? "safe" : "warning"}
          />
        </View>

        <View style={styles.teleGrid}>
          <View style={styles.teleBox}>
            <Gauge size={17} color={COLORS.brandBlueSky} />
            <Text style={styles.teleVal}>{Number(speedKmh).toFixed(1)}</Text>
            <Text style={styles.teleLabel}>km/h</Text>
          </View>
          <View style={styles.teleBox}>
            <Wind size={17} color={COLORS.alertSafe} />
            <Text style={styles.teleVal}>
              {co2Ppm != null ? Math.round(Number(co2Ppm)) : "--"}
            </Text>
            <Text style={styles.teleLabel}>CO2 (ppm)</Text>
          </View>
        </View>

        {liveStatus?.gps?.lat != null && liveStatus?.gps?.lon != null && (
          <View style={styles.coordBar}>
            <Satellite size={14} color={COLORS.brandBlueSky} />
            <Text style={styles.coordText}>
              {Number(liveStatus.gps.lat).toFixed(5)}, {Number(liveStatus.gps.lon).toFixed(5)}
            </Text>
          </View>
        )}

        <AppButton
          title={
            phoneGpsActive
              ? "Đang chia sẻ GPS điện thoại (Chạm để tắt)"
              : "Chia sẻ GPS điện thoại dự phòng"
          }
          variant={phoneGpsActive ? "safe" : "secondary"}
          icon={MapPin}
          disabled={!isReady}
          onPress={onTogglePhoneGps}
          style={{ marginTop: 10 }}
        />
        {Boolean(phoneGpsNote) && (
          <Text style={styles.gpsNote}>{phoneGpsNote}</Text>
        )}
      </AppCard>

      <CalibrationModal
        visible={showCalibModal}
        onClose={() => setShowCalibModal(false)}
        vehicleId={session?.vehicleId}
        calibration={liveStatus?.calibration}
        onStartRealCalibration={() =>
          onCabinAction("CALIBRATE_LOCK", {
            reason: "Tài xế kích hoạt cân chỉnh MediaPipe 10s",
          })
        }
      />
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
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  vehicleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  plateText: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: "900",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.brandBorderDark,
    marginVertical: 12,
  },
  presenceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  presenceText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
  },
  boldText: {
    color: COLORS.textPrimary,
    fontWeight: "700",
  },
  warnTitle: {
    color: COLORS.alertWarning,
    fontSize: 14,
    fontWeight: "800",
  },
  warnBody: {
    color: "#fde68a",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 13.5,
    fontWeight: "800",
  },
  teleGrid: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  teleBox: {
    flex: 1,
    backgroundColor: COLORS.brandDark,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
    alignItems: "center",
  },
  teleVal: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 5,
  },
  teleLabel: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    marginTop: 2,
  },
  coordBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.brandDark,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 10,
  },
  coordText: {
    color: COLORS.brandBlueLight,
    fontSize: 11,
    fontWeight: "600",
  },
  gpsNote: {
    color: COLORS.textSubtle,
    fontSize: 11,
    textAlign: "center",
    marginTop: 6,
  },
});
