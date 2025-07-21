import type { DeliveryTicket } from "@shared/schema";

export async function generateTicketPDF(ticket: DeliveryTicket): Promise<Blob> {
  // For a real implementation, you'd use a library like jsPDF or PDFKit
  // Here we'll create a simple HTML-to-PDF conversion
  
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Delivery Ticket - ${ticket.ticketNumber}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          margin: 20px;
          color: #333;
        }
        .header {
          text-align: center;
          border-bottom: 2px solid #2D7D32;
          padding-bottom: 20px;
          margin-bottom: 30px;
        }
        .company-name {
          font-size: 24px;
          font-weight: bold;
          color: #2D7D32;
          margin-bottom: 5px;
        }
        .subtitle {
          color: #FF6F00;
          font-weight: bold;
          margin-bottom: 10px;
        }
        .ticket-number {
          font-size: 12px;
          color: #666;
        }
        .content {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-bottom: 30px;
        }
        .field {
          margin-bottom: 15px;
        }
        .field-label {
          font-weight: bold;
          color: #555;
          margin-bottom: 5px;
        }
        .field-value {
          padding: 8px;
          border: 1px solid #ddd;
          background-color: #f9f9f9;
        }
        .full-width {
          grid-column: 1 / -1;
        }
        .signature-section {
          margin-top: 40px;
          border-top: 1px solid #ddd;
          padding-top: 20px;
        }
        .signature-box {
          border: 1px solid #ddd;
          height: 100px;
          margin-top: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: #f9f9f9;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="company-name">ANGRY DRAGON DELIVERY</div>
        <div class="subtitle">DELIVERY CONFIRMATION TICKET</div>
        <div class="ticket-number">Ticket #${ticket.ticketNumber}</div>
      </div>
      
      <div class="content">
        <div class="field">
          <div class="field-label">Delivery Date:</div>
          <div class="field-value">${ticket.deliveryDate}</div>
        </div>
        
        <div class="field">
          <div class="field-label">Quantity:</div>
          <div class="field-value">${ticket.quantity} units</div>
        </div>
        
        <div class="field full-width">
          <div class="field-label">Shipping From:</div>
          <div class="field-value">${ticket.shippingFrom}</div>
        </div>
        
        <div class="field full-width">
          <div class="field-label">Shipping To:</div>
          <div class="field-value">${ticket.shippingTo}</div>
        </div>
        
        <div class="field">
          <div class="field-label">Product Name:</div>
          <div class="field-value">${ticket.productName}</div>
        </div>
        
        <div class="field">
          <div class="field-label">Lot Number:</div>
          <div class="field-value">${ticket.lotNumber}</div>
        </div>
        
        ${ticket.comments ? `
        <div class="field full-width">
          <div class="field-label">Comments:</div>
          <div class="field-value">${ticket.comments}</div>
        </div>
        ` : ''}
      </div>
      
      <div class="signature-section">
        <div class="field-label">Customer Signature:</div>
        <div class="signature-box">
          ${ticket.signatureData ? 
            `<img src="${ticket.signatureData}" style="max-width: 100%; max-height: 100%; object-fit: contain;" alt="Customer Signature" />` : 
            'Signature not captured'
          }
        </div>
      </div>
      
      <div style="margin-top: 30px; font-size: 12px; color: #666; text-align: center;">
        Generated on ${new Date().toLocaleString()}<br/>
        Status: ${ticket.status.toUpperCase()}
      </div>
    </body>
    </html>
  `;

  // Convert HTML to PDF using browser's print functionality
  // In a real implementation, you'd use a proper PDF library
  const blob = new Blob([htmlContent], { type: 'text/html' });
  
  // For demonstration, we'll return the HTML as a blob
  // In production, you'd convert this to PDF using libraries like:
  // - jsPDF
  // - PDFKit
  // - Puppeteer (server-side)
  // - html2pdf.js
  
  return blob;
}

export async function printTicket(ticket: DeliveryTicket): Promise<void> {
  const pdfBlob = await generateTicketPDF(ticket);
  const url = URL.createObjectURL(pdfBlob);
  
  // Open in new window for printing
  const printWindow = window.open(url, '_blank');
  if (printWindow) {
    printWindow.onload = () => {
      printWindow.print();
    };
  }
  
  // Clean up the URL after a delay
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
