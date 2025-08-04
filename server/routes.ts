import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertDeliveryTicketSchema, type DeliveryTicket } from "@shared/schema";
import { sendSMS, formatTicketSMS } from "./sms-service";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Get all delivery tickets
  app.get("/api/tickets", async (req, res) => {
    try {
      const tickets = await storage.getAllDeliveryTickets();
      res.json(tickets);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  // Get single delivery ticket
  app.get("/api/tickets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ticket ID" });
      }
      
      const ticket = await storage.getDeliveryTicket(id);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      res.json(ticket);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  // Create new delivery ticket
  app.post("/api/tickets", async (req, res) => {
    try {
      const validatedData = insertDeliveryTicketSchema.parse(req.body);
      const ticket = await storage.createDeliveryTicket(validatedData);
      res.status(201).json(ticket);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to create ticket" });
    }
  });

  // Update delivery ticket
  app.patch("/api/tickets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ticket ID" });
      }

      const updates = req.body;
      const ticket = await storage.updateDeliveryTicket(id, updates);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      res.json(ticket);
    } catch (error) {
      res.status(500).json({ message: "Failed to update ticket" });
    }
  });

  // Delete delivery ticket
  app.delete("/api/tickets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ticket ID" });
      }

      const success = await storage.deleteDeliveryTicket(id);
      if (!success) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      res.json({ message: "Ticket deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete ticket" });
    }
  });

  // Upload ticket to Google Drive
  app.post("/api/tickets/:id/upload", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ticket ID" });
      }

      const { driveFileId } = req.body;
      if (!driveFileId) {
        return res.status(400).json({ message: "Drive file ID is required" });
      }

      const ticket = await storage.updateDeliveryTicket(id, {
        uploadedToDrive: true,
        driveFileId: driveFileId,
        status: "completed"
      });

      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      res.json(ticket);
    } catch (error) {
      res.status(500).json({ message: "Failed to update upload status" });
    }
  });

  // Send ticket via SMS
  app.post("/api/tickets/:id/sms", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ticket ID" });
      }

      const { phoneNumber } = req.body;
      if (!phoneNumber) {
        return res.status(400).json({ message: "Phone number is required" });
      }

      // Validate phone number format (basic validation)
      const phoneRegex = /^\+?[\d\s\-\(\)]+$/;
      if (!phoneRegex.test(phoneNumber)) {
        return res.status(400).json({ message: "Invalid phone number format" });
      }

      const ticket = await storage.getDeliveryTicket(id);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      const smsMessage = formatTicketSMS(ticket);
      const success = await sendSMS({
        to: phoneNumber,
        message: smsMessage
      });

      if (!success) {
        return res.status(500).json({ message: "Failed to send SMS" });
      }

      res.json({ message: "SMS sent successfully" });
    } catch (error) {
      console.error('SMS endpoint error:', error);
      res.status(500).json({ message: "Failed to send SMS" });
    }
  });

  // Send PDF link via SMS
  app.post("/api/tickets/:id/sms-pdf", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ticket ID" });
      }

      const { phoneNumber, pdfLink } = req.body;
      if (!phoneNumber) {
        return res.status(400).json({ message: "Phone number is required" });
      }
      if (!pdfLink) {
        return res.status(400).json({ message: "PDF link is required" });
      }

      // Validate phone number format (basic validation)
      const phoneRegex = /^\+?[\d\s\-\(\)]+$/;
      if (!phoneRegex.test(phoneNumber)) {
        return res.status(400).json({ message: "Invalid phone number format" });
      }

      const ticket = await storage.getDeliveryTicket(id);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      const smsMessage = formatPDFLinkSMS(ticket, pdfLink);
      const success = await sendSMS({
        to: phoneNumber,
        message: smsMessage
      });

      if (!success) {
        return res.status(500).json({ message: "Failed to send SMS" });
      }

      res.json({ message: "PDF link SMS sent successfully" });
    } catch (error) {
      console.error('PDF SMS endpoint error:', error);
      res.status(500).json({ message: "Failed to send PDF SMS" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
