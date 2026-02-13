import * as XLSX from "xlsx";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import type { Medication, Sale } from "./types";

export async function exportMedicationsToExcel(medications: Medication[]): Promise<void> {
  const data = medications.map((m) => ({
    Nom: m.name,
    Categorie: m.category,
    Prix: m.price,
    Stock: m.stock,
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = [{ wch: 30 }, { wch: 20 }, { wch: 12 }, { wch: 10 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Medicaments");

  const wbout = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
  const fileName = `medicaments_${new Date().toISOString().split("T")[0]}.xlsx`;

  if (Platform.OS === "web") {
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const filePath = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(filePath, wbout, {
    encoding: FileSystem.EncodingType.Base64,
  });

  await Sharing.shareAsync(filePath, {
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    dialogTitle: "Exporter la liste des medicaments",
  });
}

export async function exportSalesToExcel(sales: Sale[], title?: string): Promise<void> {
  const data = sales.map((s) => ({
    Date: new Date(s.date).toLocaleString("fr-FR"),
    Medicament: s.medicationName,
    Quantite: s.quantity,
    "Prix Unitaire": s.unitPrice,
    "Total": s.totalPrice,
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = [{ wch: 20 }, { wch: 30 }, { wch: 10 }, { wch: 14 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Ventes");

  const totalRow = sales.reduce((sum, s) => sum + s.totalPrice, 0);
  XLSX.utils.sheet_add_aoa(ws, [["", "", "", "TOTAL", totalRow]], { origin: -1 });

  const wbout = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
  const dateSuffix = title || new Date().toISOString().split("T")[0];
  const fileName = `ventes_${dateSuffix}.xlsx`;

  if (Platform.OS === "web") {
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const filePath = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(filePath, wbout, {
    encoding: FileSystem.EncodingType.Base64,
  });

  await Sharing.shareAsync(filePath, {
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    dialogTitle: "Exporter les ventes",
  });
}
