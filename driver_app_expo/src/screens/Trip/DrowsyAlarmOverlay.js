import { AlertOctagon, BellOff } from "lucide-react-native";
import React, { useState } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../../../mobileConfig";
import AppButton from "../../components/common/AppButton";

export default function DrowsyAlarmOverlay({
  visible,
  drowsy,
  onDismissAlarm,
  onMinimize,
}) {
  const [busy, setBusy] = useState(false);

  const handleDismiss = async () => {
    setBusy(true);
    try {
      await onDismissAlarm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <AlertOctagon size={56} color={COLORS.alertDanger} />
          <Text style={styles.title}>
            {drowsy?.isRelapse
              ? "TÁI PHẠM BUỒN NGỦ — BÁO ĐỘNG LIÊN TỤC!"
              : "BÁO ĐỘNG BUỒN NGỦ LẦN 3!"}
          </Text>
          <Text style={styles.desc}>
            {drowsy?.detail ||
              "Loa ESP32 #1 đang kêu cảnh báo. Hãy dừng xe ở vị trí an toàn và bấm nút bên dưới để tắt loa."}
          </Text>

          <AppButton
            title="TẮT LOA CẢNH BÁO NGAY"
            variant="danger"
            icon={BellOff}
            isLoading={busy}
            onPress={handleDismiss}
            style={styles.bigBtn}
          />

          <AppButton
            title="Thu gọn cảnh báo"
            variant="secondary"
            onPress={onMinimize}
            style={{ width: "100%", marginTop: 10 }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(127, 29, 29, 0.94)",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.brandDark,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: COLORS.alertDanger,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  desc: {
    color: "#fecaca",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 8,
  },
  bigBtn: {
    width: "100%",
    paddingVertical: 16,
  },
});
