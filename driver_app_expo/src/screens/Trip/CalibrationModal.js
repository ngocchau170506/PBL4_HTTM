import { Camera, CheckCircle2, Sparkles, X } from "lucide-react-native";
import React, { useState } from "react";
import { Alert, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../mobileConfig";
import AppButton from "../../components/common/AppButton";

export default function CalibrationModal({
  visible,
  onClose,
  vehicleId = "XE-01",
  calibration,
  onStartRealCalibration,
}) {
  const [sending, setSending] = useState(false);

  const running = Boolean(calibration?.running);
  const locked = Boolean(calibration?.locked);
  const percent = Number(calibration?.percent || 0);

  const handleStart = async () => {
    setSending(true);
    try {
      await onStartRealCalibration();
    } catch (err) {
      Alert.alert(
        "Không thể bắt đầu hiệu chuẩn",
        err?.message || "Kiểm tra lại kết nối tới Pi 4.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalBox}>
          <View style={styles.header}>
            <Text style={styles.title}>Hiệu chuẩn MediaPipe 478 (10s thật)</Text>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.cameraFrame}>
            <Camera size={46} color={COLORS.brandBlueSky} />
            <Text style={styles.cameraTitle}>
              {running
                ? `Đang quét MediaPipe 478 (${percent}%)`
                : `Camera Pi 4 • Xe ${vehicleId}`}
            </Text>
            <Text style={styles.cameraSub}>
              {calibration?.message ||
                "Ngồi thẳng, nhìn thẳng về phía trước và chớp mắt tự nhiên trong 10 giây để khóa ngưỡng mắt EAR cá nhân."}
            </Text>

            {running && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${percent}%` }]} />
              </View>
            )}
          </View>

          <View style={styles.infoBanner}>
            <Sparkles size={16} color={COLORS.alertSafe} />
            <Text style={styles.infoText}>
              {locked
                ? `Đã khóa cấu hình khuôn mặt${calibration?.earThreshold ? ` (EAR ≤ ${calibration.earThreshold.toFixed(2)})` : ""}. Bấm nút bên dưới nếu muốn cân chỉnh lại.`
                : "Tiến độ hiển thị trực tiếp từ Raspberry Pi 4 (không giả lập). Trong 10s quét, YOLO sẽ tạm nhường tài nguyên cho MediaPipe."}
            </Text>
          </View>

          <View style={styles.footer}>
            <AppButton
              title="Đóng"
              variant="secondary"
              onPress={onClose}
              style={{ flex: 1 }}
            />
            <AppButton
              title={running ? "Đang cân chỉnh..." : "Bắt đầu 10s trên Pi 4"}
              icon={CheckCircle2}
              isLoading={sending || running}
              disabled={sending || running}
              onPress={handleStart}
              style={{ flex: 1.8 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.82)",
    justifyContent: "center",
    padding: 18,
  },
  modalBox: {
    backgroundColor: COLORS.brandSurface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
    padding: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: "800",
  },
  cameraFrame: {
    backgroundColor: COLORS.brandDeep,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.brandPrimary,
    paddingVertical: 26,
    paddingHorizontal: 16,
    alignItems: "center",
    marginBottom: 14,
  },
  cameraTitle: {
    color: COLORS.textPrimary,
    fontWeight: "800",
    fontSize: 14,
    marginTop: 10,
    textAlign: "center",
  },
  cameraSub: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 6,
    textAlign: "center",
    lineHeight: 17,
  },
  progressTrack: {
    width: "100%",
    height: 8,
    borderRadius: 99,
    backgroundColor: COLORS.brandSurfaceElevated,
    marginTop: 14,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.brandPrimary,
  },
  infoBanner: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.alertSafeBg,
    borderColor: "rgba(16, 185, 129, 0.45)",
    borderWidth: 1,
    padding: 12,
    borderRadius: 14,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    color: "#a7f3d0",
    fontSize: 11,
    lineHeight: 16,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
  },
});
