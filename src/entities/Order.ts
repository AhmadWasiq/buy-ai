// Mock Order entity for demo purposes
export interface OrderData {
  id?: number;
  product_name: string;
  product_image?: string;
  price: number;
  quantity: number;
  voice_command?: string;
  status?: string;
  created_date?: string;
}

// Mock implementation using localStorage for persistence
export class Order {
  static async create(data: Omit<OrderData, 'id' | 'created_date'>): Promise<OrderData> {
    const orders = await this.getAll();
    const newOrder: OrderData = {
      ...data,
      id: Date.now(),
      created_date: new Date().toISOString(),
      status: data.status || 'pending'
    };
    
    const updatedOrders = [newOrder, ...orders];
    localStorage.setItem('orders', JSON.stringify(updatedOrders));
    
    return newOrder;
  }

  static async list(sort?: string): Promise<OrderData[]> {
    const orders = await this.getAll();
    
    if (sort === '-created_date') {
      return orders.sort((a, b) => 
        new Date(b.created_date || 0).getTime() - new Date(a.created_date || 0).getTime()
      );
    }
    
    return orders;
  }

  static async getById(id: number): Promise<OrderData | null> {
    const orders = await this.getAll();
    return orders.find(order => order.id === id) || null;
  }

  static async delete(id: number): Promise<boolean> {
    const orders = await this.getAll();
    const filteredOrders = orders.filter(order => order.id !== id);
    localStorage.setItem('orders', JSON.stringify(filteredOrders));
    return true;
  }

  private static async getAll(): Promise<OrderData[]> {
    try {
      const stored = localStorage.getItem('orders');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }
}


