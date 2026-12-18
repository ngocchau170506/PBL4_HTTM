import {
  BellOff,
  CheckCircle2,
  Coffee,
  Cpu,
  Crosshair,
  Moon,
  PauseCircle,
  RefreshCw,
  ShieldAlert,
  VolumeX,
  Zap,
} from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { COLORS, MONITORING_MODE_ITEMS } from "../../../mobileConfig";
import AppButton from "../../components/common/AppButton";
import AppCard from "../../components/common/AppCard";
import StatusBadge from "../../components/common/StatusBadge";

const MODE_ICONS = {
  AUTO: Zap,
  TEMP_PAUSE_30M: PauseCircle,
  REST_SLEEP_OFF: Moon,
};

export default function CabinControlCard({
  liveStatus,
  isReady,
  isResting,
  onRefresh,
  onCabinAction,
  onOpenCalibration,
  onToggleRestBreak,
}) {
  const [busyAction, setBusyAction] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastFeedback, setLastFeedback] = useState(null);

  const drowsy = liveStatus?.drowsy || {
    count: 0,
    limit: 3,
    isLevel3: false,
    isRelapse: false,
    isProbation: false,
    badgeLabel: "TỈNH TÁO 0/3",
    badgeType: "safe",
    title: "Đang theo dõi tỉnh táo",
    detail: "Đủ 3 lần buồn ngủ liên tiếp trong 2–4 phút sẽ khóa báo động trên loa ESP32 #1.",
  };

  const monitoring = liveStatus?.monitoring || {
    mode: "AUTO",
    label: "Tự động (AUTO)",
    detail: "Pi tự nhận diện hiện diện tài xế; mất mặt quá ngưỡng tự chuyển Tạm tắt 30p.",
  };

  const executeAction = async (action, label, detail = {}) => {
    if (!onCabinAction || busyAction) return;
    setBusyAction(action);
    try {
      await onCabinAction(action, detail);
      setLastFeedback({
        ok: true,
        text: `Đã gửi lệnh: ${label}`,
      });
    } catch (err) {
      const msg = err?.message || "Không thể gửi lệnh điều khiển buồng lái.";
      setLastFeedback({ ok: false, text: msg });
      Alert.alert("Lỗi điều khiển", msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handlePressSos = () => {
    const title = "Xác nhận gửi tín hiệu SOS";
    const msg =
      "Hệ thống sẽ phát báo động khẩn cấp tới Trung tâm Điều phối (không trừ điểm an toàn). Bạn chắc chắn muốn gửi?";

    if (Platform.OS === "web" && typeof window !== "undefined" && window.confirm) {
      if (window.confirm(`${title}\n\n${msg}`)) {
        executeAction("SOS", "Báo động khẩn cấp SOS", {
          reason: "Tài xế bấm SOS trên App",
        });
      }
      return;
    }

    Alert.alert(title, msg, [
      { text: "Hủy", style: "cancel" },
      {
        text: "Gửi SOS ngay",
        style: "destructive",
        onPress: () =>
          executeAction("SOS", "Báo động khẩn cấp SOS", {
            reason: "Tài xế bấm SOS trên App",
          }),
      },
    ]);
  };

  const controlsDisabled = !isReady || Boolean(busyAction);
  const strikeSlots = Array.from({ length: drowsy.limit || 3 }, (_, i) => i + 1);

  return (
    <AppCard
      variant={
        drowsy.needsEmergencyOverlay
          ? "danger"
          : drowsy.count > 0 || drowsy.isProbation
            ? "warning"
            : "default"
      }
    >
      {/* Header Pi 4 + nút Làm mới */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Cpu size={18} color={COLORS.brandBlueSky} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Điều khiển Buồng lái IoT</Text>
            <Text style={styles.subTitle}>
              {liveStatus?.vehicleId || "XE-01"}
              {liveStatus?.cpuTempC != null
                ? ` • Pi ${Math.round(Number(liveStatus.cpuTempC))}°C`
                : ""}
              {liveStatus?.fps != null ? ` • ${Number(liveStatus.fps).toFixed(0)} FPS` : ""}
              {liveStatus?.co2Ppm != null ? ` • CO2 ${Math.round(Number(liveStatus.co2Ppm))} ppm` : ""}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <StatusBadge label={drowsy.badgeLabel} type={drowsy.badgeType} />
          {onRefresh && (
            <TouchableOpacity
              onPress={handleRefresh}
              disabled={refreshing}
              style={styles.refreshBtn}
            >
              {refreshing ? (
                <ActivityIndicator size="small" color={COLORS.brandBlueSky} />
              ) : (
                <RefreshCw size={15} color={COLORS.brandBlueSky} />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Thanh cảnh báo buồn ngủ 3 nấc & Nút tắt loa lần 3 */}
      <View style={styles.drowsyBox}>
        <Text style={styles.drowsyTitle}>{drowsy.title}</Text>
        <View style={styles.strikeRow}>
          {strikeSlots.map((slot) => {
            const active = slot <= drowsy.count || drowsy.needsEmergencyOverlay;
            const danger = drowsy.needsEmergencyOverlay || slot >= (drowsy.limit || 3);
            return (
              <View
                key={slot}
                style={[
                  styles.strikeBar,
                  active && (danger ? styles.strikeDanger : styles.strikeWarn),
                ]}
              />
            );
          })}
        </View>
        <Text style={styles.drowsyDetail}>{drowsy.detail}</Text>

        <AppButton
          title="Tắt loa cảnh báo buồn ngủ (Lần 3)"
          variant={drowsy.needsEmergencyOverlay ? "danger" : "safe"}
          icon={BellOff}
          isLoading={busyAction === "DISMISS_DROWSY_ALARM"}
          disabled={controlsDisabled}
          onPress={() =>
            executeAction("DISMISS_DROWSY_ALARM", "Tắt loa buồn ngủ (kiểm tra lại 2–4p)", {
              alert_type: "DROWSY",
            })
          }
          style={{ marginTop: 8 }}
        />
      </View>

      {/* 3 Chế độ Giám sát Camera (AUTO / Tạm tắt 30p / Nghỉ-Ngủ) */}
      <Text style={styles.groupLabel}>Chế độ giám sát Camera (Pi 4)</Text>
      <View style={styles.modeRow}>
        {MONITORING_MODE_ITEMS.map((item) => {
          const Icon = MODE_ICONS[item.key] || Zap;
          const isSelected = monitoring.mode === item.key;
          const isBusy = busyAction === item.action;
          return (
            <TouchableOpacity
              key={item.action}
              activeOpacity={0.8}
              disabled={controlsDisabled}
              onPress={() =>
                executeAction(item.action, `Chế độ ${item.label}`)
              }
              style={[
                styles.modePill,
                isSelected && styles.modePillActive,
                controlsDisabled && styles.disabledBtn,
              ]}
            >
              {isBusy ? (
                <ActivityIndicator size="small" color={COLORS.textPrimary} />
              ) : (
                <Icon
                  size={15}
                  color={isSelected ? COLORS.textPrimary : COLORS.textMuted}
                />
              )}
              <Text
                style={[
                  styles.modeTitle,
                  isSelected && styles.modeTitleActive,
                ]}
              >
                {item.label}
              </Text>
              <Text style={styles.modeSub} numberOfLines={1}>
                {item.sub}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.modeHint}>{monitoring.detail}</Text>

      {/* Hàng 3 nút thao tác nhanh */}
      <Text style={[styles.groupLabel, { marginTop: 12 }]}>Thao tác nhanh tài xế</Text>
      <View style={styles.quickRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          disabled={controlsDisabled}
          onPress={() => executeAction("MUTE_ALERT", "Tắt còi 30 giây")}
          style={[styles.quickBtn, controlsDisabled && styles.disabledBtn]}
        >
          {busyAction === "MUTE_ALERT" ? (
            <ActivityIndicator size="small" color={COLORS.brandBlueSky} />
          ) : (
            <VolumeX size={18} color={COLORS.alertWarning} />
          )}
          <Text style={styles.quickBtnText}>Tắt còi 30s</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          disabled={controlsDisabled}
          onPress={() => executeAction("ACK_AWAKE", "Xác nhận tôi đang tỉnh")}
          style={[styles.quickBtn, controlsDisabled && styles.disabledBtn]}
        >
          {busyAction === "ACK_AWAKE" ? (
            <ActivityIndicator size="small" color={COLORS.brandBlueSky} />
          ) : (
            <CheckCircle2 size={18} color={COLORS.alertSafe} />
          )}
          <Text style={styles.quickBtnText}>Tôi đang tỉnh</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          disabled={controlsDisabled}
          onPress={onOpenCalibration}
          style={[styles.quickBtn, controlsDisabled && styles.disabledBtn]}
        >
          <Crosshair size={18} color={COLORS.brandBlueSky} />
          <Text style={styles.quickBtnText}>Hiệu chuẩn 10s</Text>
        </TouchableOpacity>
      </View>

      {/* Nghỉ giải lao + SOS */}
      <View style={styles.bottomActionRow}>
        <AppButton
          title={isResting ? "Kết thúc nghỉ" : "Nghỉ giải lao"}
          variant="warning"
          icon={Coffee}
          disabled={controlsDisabled}
          onPress={onToggleRestBreak}
          style={{ flex: 1 }}
        />
        <AppButton
          title="KHẨN CẤP (SOS)"
          variant="danger"
          icon={ShieldAlert}
          isLoading={busyAction === "SOS"}
          disabled={controlsDisabled}
          onPress={handlePressSos}
          style={{ flex: 1.2 }}
        />
      </View>

      {lastFeedback && (
        <View
          style={[
            styles.feedbackBar,
            lastFeedback.ok ? styles.feedbackOk : styles.feedbackErr,
          ]}
        >
          <Text style={styles.feedbackText}>{lastFeedback.text}</Text>
        </View>
      )}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 12,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
  subTitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  refreshBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: COLORS.brandDark,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
  },
  drowsyBox: {
    backgroundColor: COLORS.brandDark,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.brandBorderDark,
    padding: 12,
    marginBottom: 14,
  },
  drowsyTitle: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 8,
  },
  strikeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  strikeBar: {
    flex: 1,
    height: 8,
    borderRadius: 99,
    backgroundColor: COLORS.brandSurfaceElevated,
  },
  strikeWarn: {
    backgroundColor: COLORS.alertWarning,
  },
  strikeDanger: {
    backgroundColor: COLORS.alertDanger,
  },
  drowsyDetail: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  groupLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 8,
  },
  modeRow: {
    flexDirection: "row",
    gap: 8,
  },
  modePill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: COLORS.brandDark,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
  },
  modePillActive: {
    backgroundColor: COLORS.brandPrimaryDark,
    borderColor: COLORS.brandBlueSky,
  },
  modeTitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
  },
  modeTitleActive: {
    color: COLORS.textPrimary,
  },
  modeSub: {
    color: COLORS.textSubtle,
    fontSize: 9.5,
    textAlign: "center",
  },
  modeHint: {
    color: COLORS.textSubtle,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 6,
  },
  quickRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  quickBtn: {
    flex: 1,
    backgroundColor: COLORS.brandDark,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  quickBtnText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  bottomActionRow: {
    flexDirection: "row",
    gap: 10,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  feedbackBar: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  feedbackOk: {
    backgroundColor: COLORS.alertSafeBg,
    borderColor: "rgba(52, 211, 153, 0.45)",
  },
  feedbackErr: {
    backgroundColor: COLORS.alertDangerBg,
    borderColor: "rgba(248, 113, 113, 0.45)",
  },
  feedbackText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
});
