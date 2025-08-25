import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertDeliveryTicketSchema, type DeliveryTicket } from "@shared/schema";
import { sendSMS, sendMMS, formatTicketSMS, formatPDFLinkSMS, formatMMSMessage } from "./sms-service";
import fs from 'fs';
import path from 'path';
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

  // Temporary PDF storage for MMS
  const tempPDFs = new Map<string, Buffer>();

  // Store PDF temporarily for MMS access
  app.post("/api/store-pdf", async (req, res) => {
    try {
      const { fileName, pdfData } = req.body;
      if (!fileName || !pdfData) {
        return res.status(400).json({ message: "fileName and pdfData are required" });
      }

      // Generate unique ID for the PDF
      const pdfId = Date.now().toString() + '-' + Math.random().toString(36).substr(2, 9);
      
      // Convert base64 to buffer and store temporarily
      const pdfBuffer = Buffer.from(pdfData.split(',')[1], 'base64');
      tempPDFs.set(pdfId, pdfBuffer);
      
      // Clean up after 10 minutes
      setTimeout(() => {
        tempPDFs.delete(pdfId);
      }, 10 * 60 * 1000);

      // Return public URL for Twilio to access
      const publicUrl = `${req.protocol}://${req.get('host')}/api/temp-pdf/${pdfId}`;
      res.json({ url: publicUrl, pdfId });
    } catch (error) {
      console.error('Store PDF error:', error);
      res.status(500).json({ message: "Failed to store PDF" });
    }
  });

  // Serve temporary PDFs for MMS
  app.get("/api/temp-pdf/:pdfId", (req, res) => {
    try {
      const { pdfId } = req.params;
      const pdfBuffer = tempPDFs.get(pdfId);
      
      if (!pdfBuffer) {
        return res.status(404).json({ message: "PDF not found or expired" });
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="ticket-${pdfId}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error('Serve PDF error:', error);
      res.status(500).json({ message: "Failed to serve PDF" });
    }
  });

  // Send PDF via MMS
  app.post("/api/tickets/:id/mms", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ticket ID" });
      }

      const { phoneNumber, pdfData } = req.body;
      if (!phoneNumber) {
        return res.status(400).json({ message: "Phone number is required" });
      }
      if (!pdfData) {
        return res.status(400).json({ message: "PDF data is required" });
      }

      // Clean and validate phone number format
      console.log('Original phone number:', phoneNumber);
      let cleanedPhone = phoneNumber.replace(/[\s\-\(\)\.]/g, '');
      console.log('Cleaned phone number:', cleanedPhone);
      
      // If it doesn't start with +1, add it (assume US number)
      if (!cleanedPhone.startsWith('+1')) {
        if (cleanedPhone.startsWith('1') && cleanedPhone.length === 11) {
          cleanedPhone = '+' + cleanedPhone;
        } else if (cleanedPhone.length === 10) {
          cleanedPhone = '+1' + cleanedPhone;
        } else {
          console.log('Phone validation failed - length:', cleanedPhone.length);
          return res.status(400).json({ 
            message: `Invalid phone number format. Got "${cleanedPhone}" (length: ${cleanedPhone.length}). Please enter 10-digit US number.` 
          });
        }
      }
      
      console.log('Final formatted phone:', cleanedPhone);
      
      // Final validation - should be +1 followed by 10 digits
      const phoneRegex = /^\+1\d{10}$/;
      if (!phoneRegex.test(cleanedPhone)) {
        console.log('Phone regex validation failed for:', cleanedPhone);
        return res.status(400).json({ 
          message: `Invalid phone number format. Final format "${cleanedPhone}" failed validation. Please enter 10-digit US number.` 
        });
      }

      const ticket = await storage.getDeliveryTicket(id);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Store PDF temporarily
      const pdfId = Date.now().toString() + '-' + Math.random().toString(36).substr(2, 9);
      const pdfBuffer = Buffer.from(pdfData.split(',')[1], 'base64');
      
      // Check PDF size (600KB limit for MMS compatibility)
      console.log('PDF size:', Math.round(pdfBuffer.length / 1024), 'KB');
      if (pdfBuffer.length > 600 * 1024) {
        return res.status(400).json({ message: `PDF too large (${Math.round(pdfBuffer.length / 1024)}KB). Please keep under 600KB for MMS compatibility.` });
      }
      
      tempPDFs.set(pdfId, pdfBuffer);
      
      // Clean up after 1 hour
      setTimeout(() => {
        tempPDFs.delete(pdfId);
      }, 60 * 60 * 1000);

      // Create public URL for Twilio
      const publicUrl = `${req.protocol}://${req.get('host')}/api/temp-pdf/${pdfId}`;
      
      const mmsMessage = formatMMSMessage(ticket);
      const result = await sendMMS({
        to: cleanedPhone,
        message: mmsMessage,
        mediaUrl: publicUrl
      });

      if (!result.success) {
        tempPDFs.delete(pdfId); // Clean up on failure
        return res.status(500).json({ message: result.error || "Failed to send MMS" });
      }

      res.json({ message: "MMS sent successfully with PDF attachment" });
    } catch (error) {
      console.error('MMS endpoint error:', error);
      res.status(500).json({ message: "Failed to send MMS" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
