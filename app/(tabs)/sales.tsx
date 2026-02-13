import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
  TextInput,
  Alert,
  Platform,
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import Colors from "@/constants/colors";
import { usePharmacy } from "@/lib/pharmacy-context";
import { useAuth } from "@/lib/auth-context";
import type { Medication, Sale } from "@/lib/types";

function SaleItem({ sale }: { sale: Sale }) {
  const time = new Date(sale.date).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <View style={styles.saleItem}>
      <View style={styles.saleItemLeft}>
        <View style={styles.saleIcon}>
          <Ionicons name="medical" size={16} color={Colors.primary} />
        </View>
        <View style={styles.saleInfo}>
          <Text style={styles.saleMedName}>{sale.medicationName}</Text>
          <Text style={styles.saleDetail}>
            {sale.quantity} x {sale.unitPrice.toLocaleString("fr-FR")} Ar
          </Text>
        </View>
      </View>
      <View style={styles.saleItemRight}>
        <Text style={styles.saleTotal}>{sale.totalPrice.toLocaleString("fr-FR")} Ar</Text>
        <Text style={styles.saleTime}>{time}</Text>
      </View>
    </View>
  );
}

export default function SalesScreen() {
  const insets = useSafeAreaInsets();
  const { medications, sales, loading, addSale, refreshData } = usePharmacy();
  const { user, logout } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [selectedMed, setSelectedMed] = useState<Medication | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);

  const todaySales = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    return sales
      .filter((s) => s.date.startsWith(today))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [sales]);

  const todayRevenue = useMemo(
    () => todaySales.reduce((sum, s) => sum + s.totalPrice, 0),
    [todaySales]
  );

  const filteredMeds = useMemo(() => {
    if (!searchQuery.trim()) return medications.filter((m) => m.stock > 0);
    const q = searchQuery.toLowerCase();
    return medications.filter(
      (m) => m.stock > 0 && (m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
    );
  }, [medications, searchQuery]);

  const handleSale = async () => {
    if (!selectedMed) return;
    const qty = parseInt(quantity, 10);
    if (isNaN(qty) || qty <= 0) {
      Alert.alert("Erreur", "Veuillez entrer une quantite valide.");
      return;
    }
    if (qty > selectedMed.stock) {
      Alert.alert("Stock insuffisant", `Seulement ${selectedMed.stock} disponible(s).`);
      return;
    }

    setSaving(true);
    try {
      await addSale({
        medicationId: selectedMed.id,
        medicationName: selectedMed.name,
        quantity: qty,
        unitPrice: selectedMed.price,
        totalPrice: qty * selectedMed.price,
        date: new Date().toISOString(),
      });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setShowModal(false);
      setSelectedMed(null);
      setQuantity("1");
      setSearchQuery("");
    } catch {
      Alert.alert("Erreur", "Impossible d'enregistrer la vente.");
    } finally {
      setSaving(false);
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
          <Text style={styles.greeting}>Ventes du jour</Text>
          <Text style={styles.dateText}>
            {new Date().toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            Alert.alert("Deconnexion", "Voulez-vous vous deconnecter ?", [
              { text: "Annuler", style: "cancel" },
              { text: "Oui", style: "destructive", onPress: async () => { await logout(); router.replace("/login"); } },
            ]);
          }}
          style={styles.logoutBtn}
        >
          <Ionicons name="log-out-outline" size={20} color={Colors.danger} />
        </Pressable>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: Colors.primaryLight }]}>
          <Ionicons name="receipt-outline" size={20} color={Colors.primary} />
          <Text style={styles.statValue}>{todaySales.length}</Text>
          <Text style={styles.statLabel}>Ventes</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: Colors.accentLight }]}>
          <Ionicons name="cash-outline" size={20} color={Colors.accent} />
          <Text style={styles.statValue}>{todayRevenue.toLocaleString("fr-FR")}</Text>
          <Text style={styles.statLabel}>Recette (Ar)</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Dernieres ventes</Text>
      </View>

      {todaySales.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="cart-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>Aucune vente aujourd'hui</Text>
          <Text style={styles.emptySubtext}>
            Appuyez sur le bouton + pour enregistrer une vente
          </Text>
        </View>
      ) : (
        <FlatList
          data={todaySales}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <SaleItem sale={item} />}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          scrollEnabled={todaySales.length > 0}
        />
      )}

      <Pressable
        style={({ pressed }) => [
          styles.fab,
          { bottom: Platform.OS === "web" ? 34 + 60 : insets.bottom + 80 },
          pressed && styles.fabPressed,
        ]}
        onPress={() => {
          if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setShowModal(true);
        }}
      >
        <Ionicons name="add" size={28} color={Colors.white} />
      </Pressable>

      <Modal visible={showModal} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nouvelle vente</Text>
              <Pressable onPress={() => { setShowModal(false); setSelectedMed(null); setSearchQuery(""); }}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            {!selectedMed ? (
              <>
                <View style={styles.searchBar}>
                  <Ionicons name="search" size={18} color={Colors.textTertiary} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Rechercher un medicament..."
                    placeholderTextColor={Colors.textTertiary}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    autoFocus
                  />
                </View>

                {filteredMeds.length === 0 ? (
                  <View style={styles.emptySearch}>
                    <Text style={styles.emptySearchText}>
                      {medications.length === 0
                        ? "Ajoutez des medicaments dans l'onglet Stock"
                        : "Aucun medicament trouve"}
                    </Text>
                  </View>
                ) : (
                  <ScrollView style={styles.medList} showsVerticalScrollIndicator={false}>
                    {filteredMeds.map((med) => (
                      <Pressable
                        key={med.id}
                        style={({ pressed }) => [styles.medItem, pressed && { opacity: 0.7 }]}
                        onPress={() => {
                          setSelectedMed(med);
                          if (Platform.OS !== "web") Haptics.selectionAsync();
                        }}
                      >
                        <View style={styles.medItemLeft}>
                          <Text style={styles.medItemName}>{med.name}</Text>
                          <Text style={styles.medItemCategory}>{med.category}</Text>
                        </View>
                        <View style={styles.medItemRight}>
                          <Text style={styles.medItemPrice}>{med.price.toLocaleString("fr-FR")} Ar</Text>
                          <Text style={styles.medItemStock}>Stock: {med.stock}</Text>
                        </View>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}
              </>
            ) : (
              <View style={styles.saleForm}>
                <View style={styles.selectedMedCard}>
                  <View style={styles.selectedMedIcon}>
                    <Ionicons name="medical" size={24} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedMedName}>{selectedMed.name}</Text>
                    <Text style={styles.selectedMedPrice}>
                      {selectedMed.price.toLocaleString("fr-FR")} Ar / unite
                    </Text>
                  </View>
                  <Pressable onPress={() => setSelectedMed(null)}>
                    <Ionicons name="close-circle" size={22} color={Colors.textTertiary} />
                  </Pressable>
                </View>

                <Text style={styles.fieldLabel}>Quantite</Text>
                <View style={styles.quantityRow}>
                  <Pressable
                    style={styles.quantityBtn}
                    onPress={() => {
                      const q = Math.max(1, parseInt(quantity, 10) - 1);
                      setQuantity(q.toString());
                    }}
                  >
                    <Ionicons name="remove" size={20} color={Colors.primary} />
                  </Pressable>
                  <TextInput
                    style={styles.quantityInput}
                    value={quantity}
                    onChangeText={setQuantity}
                    keyboardType="number-pad"
                    textAlign="center"
                  />
                  <Pressable
                    style={styles.quantityBtn}
                    onPress={() => {
                      const q = parseInt(quantity, 10) + 1;
                      setQuantity(q.toString());
                    }}
                  >
                    <Ionicons name="add" size={20} color={Colors.primary} />
                  </Pressable>
                </View>

                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>
                    {(parseInt(quantity, 10) * selectedMed.price || 0).toLocaleString("fr-FR")} Ar
                  </Text>
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.confirmBtn,
                    pressed && { opacity: 0.9 },
                    saving && { opacity: 0.6 },
                  ]}
                  onPress={handleSale}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color={Colors.white} />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={20} color={Colors.white} />
                      <Text style={styles.confirmBtnText}>Valider la vente</Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.dangerLight,
    alignItems: "center",
    justifyContent: "center",
  },
  greeting: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  dateText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
    textTransform: "capitalize",
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 12,
    marginTop: 16,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    gap: 6,
  },
  statValue: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  sectionHeader: {
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  saleItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  saleItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  saleIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  saleInfo: {
    flex: 1,
  },
  saleMedName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  saleDetail: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  saleItemRight: {
    alignItems: "flex-end",
  },
  saleTotal: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  saleTime: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    marginTop: 2,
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
  fab: {
    position: "absolute",
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.9,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "85%",
    minHeight: 400,
    padding: 20,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderLight,
    alignSelf: "center",
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
  },
  medList: {
    flex: 1,
  },
  medItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  medItemLeft: {
    flex: 1,
  },
  medItemName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  medItemCategory: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    marginTop: 2,
  },
  medItemRight: {
    alignItems: "flex-end",
  },
  medItemPrice: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.primary,
  },
  medItemStock: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  emptySearch: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptySearchText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textTertiary,
    textAlign: "center",
  },
  saleForm: {
    gap: 16,
  },
  selectedMedCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.primaryLight,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  selectedMedIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedMedName: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  selectedMedPrice: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  fieldLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  quantityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  quantityBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  quantityInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.background,
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    paddingHorizontal: 16,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: Colors.background,
    borderRadius: 14,
    padding: 16,
  },
  totalLabel: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  totalValue: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: Colors.primary,
  },
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    gap: 8,
  },
  confirmBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.white,
  },
});
