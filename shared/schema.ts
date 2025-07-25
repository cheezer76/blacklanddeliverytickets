import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Define product schema
export const productSchema = z.object({
  quantity: z.number().min(1, "Quantity must be at least 1"),
  productName: z.string().min(1, "Product name is required"),
  packageType: z.string().min(1, "Package type is required"),
  lotNumber: z.string().min(1, "Lot number is required"),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const deliveryTickets = pgTable("delivery_tickets", {
  id: serial("id").primaryKey(),
  ticketNumber: text("ticket_number").notNull().unique(),
  customTicketName: text("custom_ticket_name"), // New field for custom naming
  deliveryDate: text("delivery_date").notNull(),
  shippingFrom: text("shipping_from").notNull(),
  shippingTo: text("shipping_to").notNull(),
  // Keep backward compatibility with single product fields
  quantity: integer("quantity").notNull(),
  productName: text("product_name").notNull(),
  lotNumber: text("lot_number").notNull(),
  // New field for multiple products as JSON text
  products: text("products"),
  comments: text("comments"),
  signatureData: text("signature_data"),
  status: text("status").notNull().default("pending"),
  createdAt: text("created_at").notNull(),
  uploadedToDrive: boolean("uploaded_to_drive").default(false),
  driveFileId: text("drive_file_id"),
  driveFolderId: text("drive_folder_id"), // New field for selected folder
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertDeliveryTicketSchema = createInsertSchema(deliveryTickets).omit({
  id: true,
  ticketNumber: true,
  createdAt: true,
  uploadedToDrive: true,
  driveFileId: true,
  driveFolderId: true,
}).extend({
  customTicketName: z.string().optional(),
  deliveryDate: z.string().min(1, "Delivery date is required"),
  shippingFrom: z.string().min(1, "Shipping from location is required"),
  shippingTo: z.string().min(1, "Shipping to location is required"),
  quantity: z.number().min(1, "Quantity must be at least 1"),
  productName: z.string().min(1, "Product name is required"),
  lotNumber: z.string().min(1, "Lot number is required"),
  products: z.array(productSchema).min(1, "At least one product is required"),
  comments: z.string().optional(),
  signatureData: z.string().optional(),
  status: z.string().default("pending"),
  driveFolderId: z.string().optional(),
});

export type Product = z.infer<typeof productSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertDeliveryTicket = z.infer<typeof insertDeliveryTicketSchema>;
export type DeliveryTicket = typeof deliveryTickets.$inferSelect;
