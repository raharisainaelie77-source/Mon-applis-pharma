export interface Medication {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  createdAt: string;
  updatedAt: string;
}

export interface Sale {
  id: string;
  medicationId: string;
  medicationName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  userId: string | null;
  date: string;
}

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
}
