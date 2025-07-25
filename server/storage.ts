import { users, deliveryTickets, type User, type InsertUser, type DeliveryTicket, type InsertDeliveryTicket } from "@shared/schema";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getDeliveryTicket(id: number): Promise<DeliveryTicket | undefined>;
  getDeliveryTicketByNumber(ticketNumber: string): Promise<DeliveryTicket | undefined>;
  getAllDeliveryTickets(): Promise<DeliveryTicket[]>;
  createDeliveryTicket(ticket: InsertDeliveryTicket): Promise<DeliveryTicket>;
  updateDeliveryTicket(id: number, updates: Partial<DeliveryTicket>): Promise<DeliveryTicket | undefined>;
  deleteDeliveryTicket(id: number): Promise<boolean>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private deliveryTickets: Map<number, DeliveryTicket>;
  private currentUserId: number;
  private currentTicketId: number;

  constructor() {
    this.users = new Map();
    this.deliveryTickets = new Map();
    this.currentUserId = 1;
    this.currentTicketId = 1;
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getDeliveryTicket(id: number): Promise<DeliveryTicket | undefined> {
    return this.deliveryTickets.get(id);
  }

  async getDeliveryTicketByNumber(ticketNumber: string): Promise<DeliveryTicket | undefined> {
    return Array.from(this.deliveryTickets.values()).find(
      (ticket) => ticket.ticketNumber === ticketNumber,
    );
  }

  async getAllDeliveryTickets(): Promise<DeliveryTicket[]> {
    return Array.from(this.deliveryTickets.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async createDeliveryTicket(insertTicket: InsertDeliveryTicket): Promise<DeliveryTicket> {
    const id = this.currentTicketId++;
    const ticketNumber = `ADD-${new Date().getFullYear()}-${String(id).padStart(3, '0')}`;
    const createdAt = new Date().toISOString();
    
    const ticket: DeliveryTicket = {
      ...insertTicket,
      id,
      ticketNumber,
      createdAt,
      uploadedToDrive: false,
      driveFileId: null,
      customTicketName: insertTicket.customTicketName || null,
      driveFolderId: insertTicket.driveFolderId || null,
      comments: insertTicket.comments || null,
      signatureData: insertTicket.signatureData || null,
      products: insertTicket.products ? JSON.stringify(insertTicket.products) : null,
    };
    
    this.deliveryTickets.set(id, ticket);
    return ticket;
  }

  async updateDeliveryTicket(id: number, updates: Partial<DeliveryTicket>): Promise<DeliveryTicket | undefined> {
    const ticket = this.deliveryTickets.get(id);
    if (!ticket) return undefined;
    
    const updatedTicket = { ...ticket, ...updates };
    this.deliveryTickets.set(id, updatedTicket);
    return updatedTicket;
  }

  async deleteDeliveryTicket(id: number): Promise<boolean> {
    return this.deliveryTickets.delete(id);
  }
}

export const storage = new MemStorage();
