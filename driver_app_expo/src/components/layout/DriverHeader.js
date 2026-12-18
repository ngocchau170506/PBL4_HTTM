import { Bluetooth, Wifi, WifiOff } from "lucide-react-native";
import React from "react";
import {
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { COLORS } from "../../../mobileConfig";

export default function DriverHeader({
  driverName = "Tài xế",
  vehicleId = "XE-01",
  safetyScore = 100,
  session,
  liveStatus,
  bleState,
  onOpenConnect,
  onOpenProfile,
}) {
  const isBleConnected = Boolean(bleState?.connected);
  const isConnected = Boolean(liveStatus?.connected);
  const isConfigured = Boolean(session?.isServerLoggedIn);

  let pillLabel = "Đăng nhập";
  let pillTone = "offline";
  if (isBleConnected && !isConnected) {
    pillLabel = "BLE Dự phòng";
    pillTone = "pi";
  } else if (isConfigured) {
    pillLabel = isConnected
      ? isBleConnected
        ? "Server + BLE"
        : "Server Online"
      : "Server (Chờ)";
    pillTone = isConnected ? "online" : "offline";
  }

  return (
    <View style={styles.header}>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onOpenProfile}
        style={styles.userRow}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {driverName ? driverName.charAt(0).toUpperCase() : "T"}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting} numberOfLines={1}>
            {driverName || "Tài xế"}{session?.isAdmin ? " (Admin)" : ""}
          </Text>
          <Text style={styles.subText} numberOfLines={1}>
            Xe {vehicleId} • Uy tín:{" "}
            <Text style={styles.scoreHighlight}>{safetyScore}/100</Text>
          </Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onOpenConnect}
        style={[
          styles.netBadge,
          pillTone === "online"
            ? styles.netOnline
            : pillTone === "pi"
              ? styles.netPi
              : styles.netOffline,
        ]}
      >
        {pillTone === "online" ? (
          <Wifi size={14} color={COLORS.alertSafe} />
        ) : pillTone === "pi" ? (
          <Bluetooth size={14} color={COLORS.brandBlueSky} />
        ) : (
          <WifiOff size={14} color={COLORS.alertWarning} />
        )}
        <Text
          style={[
            styles.netText,
            {
              color:
                pillTone === "online"
                  ? COLORS.alertSafe
                  : pillTone === "pi"
                    ? COLORS.brandBlueSky
                    : COLORS.alertWarning,
            },
          ]}
        >
          {pillLabel}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: COLORS.brandDark,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.brandBorderDark,
    paddingTop:
      Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 12 : 10,
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    marginRight: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.brandBlueNight,
    borderWidth: 1.5,
    borderColor: COLORS.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: COLORS.brandBlueSky,
    fontWeight: "900",
    fontSize: 16,
  },
  greeting: {
    color: COLORS.textPrimary,
    fontWeight: "800",
    fontSize: 15,
  },
  subText: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontWeight: "500",
  },
  scoreHighlight: {
    color: COLORS.alertWarning,
    fontWeight: "900",
  },
  netBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  netOnline: {
    backgroundColor: "rgba(16, 185, 129, 0.18)",
    borderColor: "rgba(16, 185, 129, 0.45)",
  },
  netPi: {
    backgroundColor: "rgba(59, 130, 246, 0.2)",
    borderColor: "rgba(96, 165, 250, 0.5)",
  },
  netOffline: {
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    borderColor: "rgba(245, 158, 11, 0.5)",
  },
  netText: {
    fontSize: 11,
    fontWeight: "800",
  },
});
