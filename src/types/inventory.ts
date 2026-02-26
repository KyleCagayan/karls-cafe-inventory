export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  category: string;
  unit: string;
  lowThreshold: number;
  CreatedAt: number;
  lastUpdated: number;
}

export interface Category {
  id: string;
  name: string;
}