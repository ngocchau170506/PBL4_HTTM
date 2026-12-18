import { Calendar, RefreshCw, Route } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS } from "../../../mobileConfig";
import AppButton from "../../components/common/AppButton";
import AppCard from "../../components/common/AppCard";
import StatusBadge from "../../components/common/StatusBadge";
import {
  classifySafetyScore,
  formatTimestampVN,
} from "../../services/statusNormalizer";

export default function ScoreScreen({
  session,
  scoreSummary,
  onRefresh,
  onOpenConnect,
}) {
  const isServerPaired = Boolean(session?.isServerPaired);
  const currentScore = scoreSummary?.current_score ?? 100;
  const scoreInfo = classifySafetyScore(currentScore);
  const trips = Array.isArray(scoreSummary?.trips) ? scoreSummary.trips : [];

  const scoreColor =
    scoreInfo.tier === "RED_LOCKED"
      ? COLORS.alertDanger
      : scoreInfo.tier === "YELLOW_WARN"
        ? COLORS.alertWarning
        : COLORS.alertSafe;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 28 }}
    >
      {/* Vòng Điểm Uy Tín (/100) */}
      <AppCard variant={scoreInfo.cardVariant} style={styles.scoreHero}>
        <View style={[styles.scoreCircle, { borderColor: scoreColor }]}>
          <Text style={[styles.scoreNum, { color: scoreColor }]}>
            {currentScore}
          </Text>
          <Text style={styles.scoreMax}>/100 điểm</Text>
        </View>
        <View style={{ flex: 1 }}>
          <StatusBadge label={scoreInfo.badgeLabel} type={scoreInfo.badgeType} />
          <Text style={styles.heroTitle}>
            {scoreSummary?.driver_name || session?.driverName || "Hồ sơ Uy tín"}
          </Text>
          <Text style={styles.heroSub}>{scoreInfo.description}</Text>
        </View>
      </AppCard>

      {!isServerPaired && (
        <AppCard variant="warning">
          <Text style={styles.warnTitle}>Chưa đăng nhập Server (:5000)</Text>
          <Text style={styles.warnBody}>
            Dữ liệu điểm uy tín và lịch sử chuyến đi được đồng bộ từ Server. Hãy đăng nhập tài khoản để xem số liệu thực tế.
          </Text>
          <AppButton
            title="Đăng nhập Server ngay"
            onPress={onOpenConnect}
            style={{ marginTop: 10 }}
          />
        </AppCard>
      )}

      {/* Lịch sử chuyến đi */}
      <AppCard>
        <View style={styles.rowHeader}>
          <View style={styles.rowTitleWrap}>
            <Route size={18} color={COLORS.brandBlueSky} />
            <Text style={styles.sectionTitle}>
              Lịch sử Chuyến đi ({trips.length})
            </Text>
          </View>
          {isServerPaired && onRefresh && (
            <TouchableOpacity onPress={onRefresh} style={styles.refreshBtn}>
              <RefreshCw size={15} color={COLORS.brandBlueSky} />
            </TouchableOpacity>
          )}
        </View>

        {trips.length === 0 ? (
          <Text style={styles.emptyText}>
            Chưa có dữ liệu chuyến đi nào được ghi nhận cho xe{" "}
            {session?.vehicleId || "XE-01"}.
          </Text>
        ) : (
          trips.map((trip) => {
            const isActive = String(trip.status || "").toUpperCase() === "ACTIVE";
            const tScore =
              trip.safety_score != null ? Number(trip.safety_score).toFixed(0) : "100";
            return (
              <View key={trip.trip_id} style={styles.tripRow}>
                <View style={{ flex: 1 }}>
                  <View style={styles.tripTop}>
                    <Text style={styles.tripId} numberOfLines={1}>
                      Chuyến #{String(trip.trip_id).slice(-8)}
                    </Text>
                    <StatusBadge
                      label={isActive ? "ĐANG CHẠY" : "HOÀN TẤT"}
                      type={isActive ? "safe" : "info"}
                    />
                  </View>
                  <View style={styles.tripMetaRow}>
                    <Calendar size={12} color={COLORS.textSubtle} />
                    <Text style={styles.tripMeta}>
                      {formatTimestampVN(trip.started_at)}
                    </Text>
                  </View>
                  <Text style={styles.tripStats}>
                    Quãng đường: {Number(trip.distance_km || 0).toFixed(1)} km • Vi phạm:{" "}
                    {trip.violation_count || 0} • Tắt còi: {trip.mute_count || 0}
                  </Text>
                </View>

                <View style={styles.tripScoreBox}>
                  <Text style={styles.tripScoreVal}>{tScore}</Text>
                  <Text style={styles.tripScoreLbl}>điểm</Text>
                </View>
              </View>
            );
          })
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
  scoreHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  scoreCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.brandDeep,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreNum: {
    fontSize: 24,
    fontWeight: "900",
  },
  scoreMax: {
    color: COLORS.textMuted,
    fontSize: 10,
  },
  heroTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 6,
  },
  heroSub: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 4,
  },
  warnTitle: {
    color: COLORS.alertWarning,
    fontSize: 14,
    fontWeight: "800",
  },
  warnBody: {
    color: "#fde68a",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 5,
  },
  rowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  rowTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "800",
  },
  refreshBtn: {
    padding: 7,
    borderRadius: 10,
    backgroundColor: COLORS.brandDark,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  tripRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.brandBorderDark,
  },
  tripTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  tripId: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: "800",
  },
  tripMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  tripMeta: {
    color: COLORS.textSubtle,
    fontSize: 11,
  },
  tripStats: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  tripScoreBox: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.brandDark,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.brandBorder,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  tripScoreVal: {
    color: COLORS.brandBlueSky,
    fontSize: 16,
    fontWeight: "900",
  },
  tripScoreLbl: {
    color: COLORS.textSubtle,
    fontSize: 10,
  },
});
