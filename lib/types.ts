export interface Medication {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
}

export interface Sale {
  id: string;
  medicationId: string;
  medicationName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  date: string;
}

export interface DailySummary {
  date: string;
  totalSales: number;
  totalRevenue: number;
  topMedication: string;
}
