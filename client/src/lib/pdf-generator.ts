import jsPDF from 'jspdf';
import type { DeliveryTicket } from "@shared/schema";
import logoPath from "@assets/Angry Dragon Delivery_1753132023280.png";

export async function generateTicketPDF(ticket: DeliveryTicket): Promise<Blob> {
  const pdf = new jsPDF({
    compress: true,
    precision: 2
  });
  
  // Set up the document
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 20;
  let yPosition = margin;
  
  // Function to check if we need a page break
  const checkPageBreak = (spaceNeeded: number) => {
    if (yPosition + spaceNeeded > pageHeight - margin) {
      pdf.addPage();
      yPosition = margin + 20; // Start with some top margin on new page
      return true; // Page was added
    }
    return false; // No page break needed
  };
  
  // Helper function to add text and move Y position
  const addText = (text: string, fontSize: number = 12, isBold: boolean = false, color: string = '#000000') => {
    pdf.setFontSize(fontSize);
    pdf.setFont('helvetica', isBold ? 'bold' : 'normal');
    pdf.setTextColor(color);
    pdf.text(text, margin, yPosition);
    yPosition += fontSize * 0.6; // Line spacing
  };
  
  const addField = (label: string, value: string) => {
    pdf.setFont('helvetica', 'bold');
    pdf.text(label, margin, yPosition);
    yPosition += 8;
    pdf.setFont('helvetica', 'normal');
    pdf.text(value, margin, yPosition);
    yPosition += 15;
  };

  const addFieldsOnSameLine = (fields: { label: string, value: string }[]) => {
    const fieldWidth = (pageWidth - 2 * margin) / fields.length;
    
    // Add labels
    fields.forEach((field, index) => {
      pdf.setFont('helvetica', 'bold');
      pdf.text(field.label, margin + index * fieldWidth, yPosition, {
        maxWidth: fieldWidth - 5
      });
    });
    yPosition += 8;
    
    // Add values
    fields.forEach((field, index) => {
      pdf.setFont('helvetica', 'normal');
      pdf.text(field.value, margin + index * fieldWidth, yPosition, {
        maxWidth: fieldWidth - 5
      });
    });
    yPosition += 15;
  };
  
  // Add logo at the top with compression
  try {
    const logoHeight = 25; // Reduced size
    const logoWidth = 50; // Reduced size
    const logoX = (pageWidth - logoWidth) / 2;
    
    // Add logo with compression options
    pdf.addImage(logoPath, 'JPEG', logoX, yPosition, logoWidth, logoHeight, undefined, 'MEDIUM');
    yPosition += logoHeight + 8;
  } catch (error) {
    // If logo fails to load, add text header instead
    pdf.setFontSize(20); // Reduced font size
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor('#2D7D32');
    pdf.text('ANGRY DRAGON DELIVERY', pageWidth / 2, yPosition, { align: 'center' });
    yPosition += 20;
  }
  
  pdf.setFontSize(16);
  pdf.setTextColor('#FF6F00');
  pdf.text('DELIVERY CONFIRMATION TICKET', pageWidth / 2, yPosition, { align: 'center' });
  yPosition += 12;
  
  pdf.setFontSize(12);
  pdf.setTextColor('#666666');
  pdf.text(`Ticket #${ticket.ticketNumber}`, pageWidth / 2, yPosition, { align: 'center' });
  yPosition += 15;
  
  // Draw header line
  pdf.setDrawColor('#2D7D32');
  pdf.setLineWidth(2);
  pdf.line(margin, yPosition, pageWidth - margin, yPosition);
  yPosition += 15;
  
  // Reset color for content
  pdf.setTextColor('#000000');
  
  // Content fields - put delivery info on same line to save space
  addFieldsOnSameLine([
    { label: 'Date:', value: new Date(ticket.deliveryDate).toLocaleDateString() },
    { label: 'From:', value: ticket.shippingFrom },
    { label: 'To:', value: ticket.shippingTo }
  ]);
  
  // Products section header
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor('#2D7D32');
  pdf.text('PRODUCTS:', margin, yPosition);
  yPosition += 12;
  
  // Get products from either the new products array or fallback to single product fields
  let products: Array<{ quantity: number; productName: string; packageType?: string; lotNumber: string }> = [];
  
  if (ticket.products) {
    try {
      // Try to parse JSON products
      products = JSON.parse(ticket.products);
    } catch (error) {
      // Fallback to single product
      products = [{ quantity: ticket.quantity, productName: ticket.productName, lotNumber: ticket.lotNumber }];
    }
  } else {
    // Fallback to single product
    products = [{ quantity: ticket.quantity, productName: ticket.productName, lotNumber: ticket.lotNumber }];
  }
    
  // Display each product with new order: quantity, product name, package type, lot number
  products.forEach((product, index) => {
    const fields = [
      { label: 'Quantity:', value: `${product.quantity} units` },
      { label: 'Product Name:', value: product.productName },
    ];
    
    if (product.packageType) {
      fields.push({ label: 'Package Type:', value: product.packageType });
    }
    
    fields.push({ label: 'Lot Number:', value: product.lotNumber });
    
    addFieldsOnSameLine(fields);
    yPosition += 2; // Reduced space between product lines
  });
  
  if (ticket.comments) {
    addField('Comments:', ticket.comments);
  }
  
  // Signature section - check for page break before signature
  yPosition += 8;
  
  // Check if signature section needs a new page (need ~80 units for signature section)
  checkPageBreak(80);
  
  pdf.setDrawColor('#DDDDDD');
  pdf.setLineWidth(1);
  pdf.line(margin, yPosition, pageWidth - margin, yPosition);
  yPosition += 10;
  
  pdf.setFont('helvetica', 'bold');
  pdf.text('Customer Signature:', margin, yPosition);
  yPosition += 10;
  
  // Signature box
  const signatureBoxHeight = 50; // Reduced height slightly
  pdf.setDrawColor('#CCCCCC');
  pdf.rect(margin, yPosition, pageWidth - 2 * margin, signatureBoxHeight);
  
  // Add signature image if available
  if (ticket.signatureData && ticket.signatureData.trim() !== '') {
    try {
      // Add a visual border to signature area for testing
      pdf.setFillColor('#F0F0F0');
      pdf.rect(margin + 3, yPosition + 3, pageWidth - 2 * margin - 6, signatureBoxHeight - 6, 'F');
      
      // Add the signature with proper dimensions
      const signatureWidth = pageWidth - 2 * margin - 10;
      const signatureHeight = signatureBoxHeight - 10;
      
      pdf.addImage(
        ticket.signatureData,
        'JPEG',
        margin + 5,
        yPosition + 5,
        signatureWidth,
        signatureHeight,
        undefined,
        'FAST'
      );
      
      console.log('Signature added successfully to PDF');
      
    } catch (error) {
      console.error('Signature error details:', error);
      
      // Show detailed error in PDF
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor('#FF0000');
      pdf.text('ERROR: Failed to render signature', margin + 5, yPosition + 15);
      pdf.text('Signature format: ' + (ticket.signatureData.substring(0, 30) + '...'), margin + 5, yPosition + 25);
      pdf.text('Data length: ' + ticket.signatureData.length, margin + 5, yPosition + 35);
    }
  } else {
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor('#FF0000');
    pdf.text('NO SIGNATURE DATA FOUND', margin + 5, yPosition + signatureBoxHeight / 2);
  }
  
  yPosition += signatureBoxHeight + 20;
  
  // Footer
  pdf.setFontSize(10);
  pdf.setTextColor('#666666');
  const footerText = `Generated on ${new Date().toLocaleString()} | Status: ${ticket.status.toUpperCase()}`;
  pdf.text(footerText, pageWidth / 2, yPosition, { align: 'center' });
  
  // Convert to blob
  const pdfBlob = pdf.output('blob');
  return pdfBlob;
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
