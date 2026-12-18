import { Cpu, Link2, ShieldCheck, Trash2, Truck } from "lucide-react-native";
import React from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../../mobileConfig";
import AppButton from "../../components/common/AppButton";
import AppCard from "../../components/common/AppCard";
import StatusBadge from "../../components/common/StatusBadge";

export default function ProfileScreen({
  session,
  scoreSummary,
  liveStatus,
  bleState,
  onOpenConnect,
  onClearSession,
}) {
  const driverName =
    session?.isAdmin
      ? session?.driverName || "Quản trị viên"
      : scoreSummary?.driver_name || session?.driverName || "Tài xế";
  const vehicleId = session?.vehicleId || "XE-01";
  const isBleConnected = Boolean(bleState?.connected);

  const handleConfirmClear = () => {
    Alert.alert(
      "Đăng xuất tài khoản",
      "Xóa phiên đăng nhập đã lưu trên điện thoại?",
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Đăng xuất",
          style: "destructive",
          onPress: onClearSession,
        },
      ],
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      {/* Thẻ tóm tắt tài khoản & xe */}
      <AppCard variant="active" style={styles.heroCard}>
        <View style={styles.avatarBig}>
          <Text style={styles.avatarBigText}>
            {driverName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroName}>{driverName}</Text>
          <Text style={styles.heroSub}>
            Xe phụ trách: {vehicleId}
            {session?.username ? ` • TK: ${session.username}` : ""}
            {session?.isAdmin ? " • QUẢN TRỊ" : ""}
          </Text>
          <View style={{ marginTop: 8 }}>
            <StatusBadge
              label={
                liveStatus?.connected
                  ? isBleConnected
                    ? "SERVER ONLINE + BLE"
                    : "ĐANG NỐI SERVER"
                  : isBleConnected
                    ? "ĐANG NỐI BLE DỰ PHÒNG"
                    : "CHƯA KẾT NỐI"
              }
              type={liveStatus?.connected || isBleConnected ? "safe" : "warning"}
            />
          </View>
        </View>
      </AppCard>

      {/* Thông tin kết nối hiện tại */}
      <AppCard>
        <View style={styles.sectionHeader}>
          <Cpu size={18} color={COLORS.brandBlueSky} />
          <Text style={styles.sectionTitle}>Thông số Kết nối Hệ thống</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Luồng chuẩn</Text>
          <Text style={styles.infoVal}>Expo ⇄ Server ⇄ Pi 4</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Địa chỉ Server</Text>
          <Text style={styles.infoVal} numberOfLines={1}>
            {session?.serverUrl || "--"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Quyền tài khoản</Text>
          <Text style={styles.infoVal}>
            {session?.isServerLoggedIn
              ? session?.isAdmin
                ? "Quản trị (Admin)"
                : "Tài xế (Driver)"
              : "Chưa đăng nhập"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Kênh BLE ESP32 #2</Text>
          <Text style={styles.infoVal}>
            {isBleConnected
              ? `Đã nối (${bleState.deviceName})`
              : bleState?.nativeSupported
                ? "Sẵn sàng quét"
                : "Cần APK / Dev Build"}
          </Text>
        </View>

        <AppButton
          title="Đăng nhập / Cấu hình BLE"
          icon={Link2}
          onPress={onOpenConnect}
          style={{ marginTop: 12 }}
        />

        {session?.isServerLoggedIn && (
          <AppButton
            title="Đăng xuất phiên trên máy"
            variant="danger"
            icon={Trash2}
            onPress={handleConfirmClear}
            style={{ marginTop: 8 }}
          />
        )}
      </AppCard>

      {/* Ghi chú kiến trúc thống nhất */}
      <AppCard variant="safe">
        <View style={styles.sectionHeader}>
          <ShieldCheck size={18} color={COLORS.alertSafe} />
          <Text style={styles.sectionTitle}>PI_AI — Kiến trúc Thống nhất</Text>
        </View>
        <Text style={styles.noteText}>
          • Đăng nhập trực tiếp bằng tài khoản trên Expo App (không phụ thuộc Web App hay OTP).
          {"\n"}• Tài khoản Admin tự mở thêm tab Quản trị (Live Camera, danh sách thiết bị, duyệt khiếu nại).
          {"\n"}• Kênh BLE ESP32 #2 hỗ trợ điều khiển độc lập khi mất Wi-Fi và chuyển tiếp dữ liệu dự phòng qua 4G.
        </Text>
        <View style={styles.footerTag}>
          <Truck size={14} color={COLORS.alertSafe} />
          <Text style={styles.footerTagText}>
            PI_AI Unified App • Expo ⇄ Server ⇄ Pi + BLE Fallback
          </Text>
        </View>
      </AppCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.brandDeep,
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  avatarBig: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: COLORS.brandBlueNight,
    borderWidth: 2,
    borderColor: COLORS.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarBigText: {
    color: COLORS.brandBlueSky,
    fontSize: 26,
    fontWeight: "900",
  },
  heroName: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: "900",
  },
  heroSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.brandBorderDark,
  },
  infoLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  infoVal: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },
  noteText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 19,
  },
  footerTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  footerTagText: {
    color: COLORS.alertSafe,
    fontSize: 11.5,
    fontWeight: "700",
  },
});
