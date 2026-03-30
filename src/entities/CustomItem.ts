// Mock CustomItem entity for demo purposes
export interface CustomItemData {
  id?: number;
  name: string;
  description?: string;
  preferred_brand?: string;
  estimated_price?: number;
  category: 'groceries' | 'household' | 'personal' | 'electronics' | 'other';
  created_date?: string;
}

// Mock implementation using localStorage for persistence
export class CustomItem {
  static async create(data: Omit<CustomItemData, 'id' | 'created_date'>): Promise<CustomItemData> {
    const items = await this.getAll();
    const newItem: CustomItemData = {
      ...data,
      id: Date.now(),
      created_date: new Date().toISOString()
    };
    
    const updatedItems = [newItem, ...items];
    localStorage.setItem('customItems', JSON.stringify(updatedItems));
    
    return newItem;
  }

  static async list(sort?: string): Promise<CustomItemData[]> {
    const items = await this.getAll();
    
    if (sort === '-created_date') {
      return items.sort((a, b) => 
        new Date(b.created_date || 0).getTime() - new Date(a.created_date || 0).getTime()
      );
    }
    
    return items;
  }

  static async getById(id: number): Promise<CustomItemData | null> {
    const items = await this.getAll();
    return items.find(item => item.id === id) || null;
  }

  static async delete(id: number): Promise<boolean> {
    const items = await this.getAll();
    const filteredItems = items.filter(item => item.id !== id);
    localStorage.setItem('customItems', JSON.stringify(filteredItems));
    return true;
  }

  private static async getAll(): Promise<CustomItemData[]> {
    try {
      const stored = localStorage.getItem('customItems');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }
}
