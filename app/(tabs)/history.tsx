import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { usePharmacy } from "@/lib/pharmacy-context";
import { exportSalesToExcel } from "@/lib/excel";
import type { Sale } from "@/lib/types";

interface DayGroup {
  date: string;
  label: string;
  sales: Sale[];
  totalRevenue: number;
  totalItems: number;
}

function DaySaleItem({ sale }: { sale: Sale }) {
  const time = new Date(sale.date).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <View style={styles.saleRow}>
      <View style={styles.saleRowLeft}>
        <Text style={styles.saleRowName}>{sale.medicationName}</Text>
        <Text style={styles.saleRowQty}>
          {sale.quantity} x {sale.unitPrice.toLocaleString("fr-FR")} Ar
        </Text>
      </View>
      <View style={styles.saleRowRight}>
        <Text style={styles.saleRowTotal}>{sale.totalPrice.toLocaleString("fr-FR")} Ar</Text>
        <Text style={styles.saleRowTime}>{time}</Text>
      </View>
    </View>
  );
}

function DayCard({
  group,
  expanded,
  onToggle,
  onExport,
}: {
  group: DayGroup;
  expanded: boolean;
  onToggle: () => void;
  onExport: () => void;
}) {
  return (
    <View style={styles.dayCard}>
      <Pressable style={styles.dayCardHeader} onPress={onToggle}>
        <View style={styles.dayCardLeft}>
          <View style={styles.dayIconWrap}>
            <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
          </View>
          <View>
            <Text style={styles.dayLabel}>{group.label}</Text>
            <Text style={styles.daySummary}>
              {group.sales.length} vente(s) - {group.totalItems} article(s)
            </Text>
          </View>
        </View>
        <View style={styles.dayCardRight}>
          <Text style={styles.dayRevenue}>
            {group.totalRevenue.toLocaleString("fr-FR")} Ar
          </Text>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={Colors.textTertiary}
          />
        </View>
      </Pressable>

      {expanded && (
        <View style={styles.dayCardBody}>
          {group.sales.map((sale) => (
            <DaySaleItem key={sale.id} sale={sale} />
          ))}
          <Pressable
            style={({ pressed }) => [styles.exportDayBtn, pressed && { opacity: 0.7 }]}
            onPress={onExport}
          >
            <Ionicons name="download-outline" size={16} color={Colors.primary} />
            <Text style={styles.exportDayBtnText}>Exporter ce jour</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const { sales, loading } = usePharmacy();
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const dayGroups = useMemo(() => {
    const groups = new Map<string, Sale[]>();
    const sorted = [...sales].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    sorted.forEach((sale) => {
      const dateKey = sale.date.split("T")[0];
      if (!groups.has(dateKey)) groups.set(dateKey, []);
      groups.get(dateKey)!.push(sale);
    });

    const result: DayGroup[] = [];
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];

    groups.forEach((daySales, dateKey) => {
      let label: string;
      if (dateKey === today) label = "Aujourd'hui";
      else if (dateKey === yesterday) label = "Hier";
      else
        label = new Date(dateKey).toLocaleDateString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
        });

      result.push({
        date: dateKey,
        label,
        sales: daySales,
        totalRevenue: daySales.reduce((s, v) => s + v.totalPrice, 0),
        totalItems: daySales.reduce((s, v) => s + v.quantity, 0),
      });
    });

    return result;
  }, [sales]);

  const totalAllTime = useMemo(
    () => sales.reduce((sum, s) => sum + s.totalPrice, 0),
    [sales]
  );

  const handleExportDay = async (group: DayGroup) => {
    setExporting(true);
    try {
      await exportSalesToExcel(group.sales, group.date);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // silent fail
    } finally {
      setExporting(false);
    }
  };

  const handleExportAll = async () => {
    if (sales.length === 0) return;
    setExporting(true);
    try {
      await exportSalesToExcel(sales, "complet");
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // silent fail
    } finally {
      setExporting(false);
    }
  };

  const webTopInset = Platform.OS === "web" ? 67 : 0;

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Historique</Text>
          <Text style={styles.subtitle}>{sales.length} vente(s) au total</Text>
        </View>
        {sales.length > 0 && (
          <Pressable
            onPress={handleExportAll}
            style={({ pressed }) => [styles.exportBtn, pressed && { opacity: 0.7 }]}
            disabled={exporting}
          >
            {exporting ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Ionicons name="download-outline" size={20} color={Colors.primary} />
            )}
          </Pressable>
        )}
      </View>

      {sales.length > 0 && (
        <View style={styles.totalCard}>
          <View style={styles.totalCardIcon}>
            <Ionicons name="trending-up" size={24} color={Colors.white} />
          </View>
          <View>
            <Text style={styles.totalCardLabel}>Chiffre d'affaires total</Text>
            <Text style={styles.totalCardValue}>
              {totalAllTime.toLocaleString("fr-FR")} Ar
            </Text>
          </View>
        </View>
      )}

      {dayGroups.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="bar-chart-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>Aucun historique</Text>
          <Text style={styles.emptySubtext}>
            Les ventes enregistrees apparaitront ici
          </Text>
        </View>
      ) : (
        <FlatList
          data={dayGroups}
          keyExtractor={(item) => item.date}
          renderItem={({ item }) => (
            <DayCard
              group={item}
              expanded={expandedDate === item.date}
              onToggle={() =>
                setExpandedDate((prev) => (prev === item.date ? null : item.date))
              }
              onExport={() => handleExportDay(item)}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          scrollEnabled={dayGroups.length > 0}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  exportBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  totalCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.primary,
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 16,
    borderRadius: 16,
    padding: 18,
    gap: 14,
  },
  totalCardIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  totalCardLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.8)",
  },
  totalCardValue: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.white,
    marginTop: 2,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  dayCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: "hidden",
  },
  dayCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  dayCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  dayIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  dayLabel: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    textTransform: "capitalize",
  },
  daySummary: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  dayCardRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  dayRevenue: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  dayCardBody: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  saleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  saleRowLeft: {
    flex: 1,
  },
  saleRowName: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.text,
  },
  saleRowQty: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  saleRowRight: {
    alignItems: "flex-end",
  },
  saleRowTotal: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  saleRowTime: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    marginTop: 2,
  },
  exportDayBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    marginTop: 4,
  },
  exportDayBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: Colors.primary,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingBottom: 80,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    marginTop: 8,
  },
  emptySubtext: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    textAlign: "center",
    paddingHorizontal: 40,
  },
});
