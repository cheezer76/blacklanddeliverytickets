import jsPDF from 'jspdf';
import type { DeliveryTicket } from "@shared/schema";
import logoPath from "@assets/c691ccbd-4c71-4fdb-aa39-1ddb06f171b6_1755887094496.png";

export async function generateTicketPDF(ticket: DeliveryTicket): Promise<Blob> {
  console.log('PDF Generator received ticket data:', ticket);
  console.log('Ticket fields - shippingFrom:', ticket.shippingFrom, 'shippingTo:', ticket.shippingTo, 'products:', ticket.products);
  
  const pdf = new jsPDF({
    compress: true,
    precision: 1,  // Lower precision for smaller files
    format: 'a4',
    unit: 'mm'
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
  
  // Add Blackland logo (compressed for MMS)
  try {
    const logoImg = new Image();
    logoImg.src = logoPath;
    
    await new Promise((resolve, reject) => {
      logoImg.onload = resolve;
      logoImg.onerror = reject;
    });
    
    // Create a canvas to compress the logo
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Much smaller dimensions for MMS
    const maxLogoWidth = 40;
    const maxLogoHeight = 20;
    const logoAspectRatio = logoImg.width / logoImg.height;
    
    let logoWidth = maxLogoWidth;
    let logoHeight = maxLogoWidth / logoAspectRatio;
    
    if (logoHeight > maxLogoHeight) {
      logoHeight = maxLogoHeight;
      logoWidth = maxLogoHeight * logoAspectRatio;
    }
    
    // Set canvas size and draw compressed image
    canvas.width = logoWidth * 2; // Scale for quality
    canvas.height = logoHeight * 2;
    ctx?.drawImage(logoImg, 0, 0, canvas.width, canvas.height);
    
    // Convert to compressed JPEG
    const compressedLogoData = canvas.toDataURL('image/jpeg', 0.3); // Very low quality for size
    
    // Center the logo
    const logoX = (pageWidth - logoWidth) / 2;
    pdf.addImage(compressedLogoData, 'JPEG', logoX, yPosition, logoWidth, logoHeight);
    yPosition += logoHeight + 8;
  } catch (error) {
    console.log('Logo failed to load, using text header');
    // Fallback to text header
    pdf.setFontSize(16);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor('#1e40af'); // Texas blue
    const headerText = 'BLACKLAND DELIVERY';
    const headerWidth = pdf.getTextWidth(headerText);
    pdf.text(headerText, (pageWidth - headerWidth) / 2, yPosition);
    yPosition += 15;
  }
  
  pdf.setFontSize(16);
  pdf.setTextColor('#dc2626'); // Texas red
  pdf.text('DELIVERY CONFIRMATION TICKET', pageWidth / 2, yPosition, { align: 'center' });
  yPosition += 12;
  
  pdf.setFontSize(12);
  pdf.setTextColor('#666666');
  pdf.text(`Ticket #${ticket.ticketNumber}`, pageWidth / 2, yPosition, { align: 'center' });
  yPosition += 15;
  
  // Draw header line
  pdf.setDrawColor('#1e40af'); // Texas blue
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
  pdf.setTextColor('#1e40af'); // Texas blue
  pdf.text('PRODUCTS:', margin, yPosition);
  yPosition += 12;
  
  // Get products from either the new products array or fallback to single product fields
  let products: Array<{ quantity: number; productName: string; packageType?: string; lotNumber: string }> = [];
  
  console.log('Processing products - ticket.products type:', typeof ticket.products, 'value:', ticket.products);
  
  if (ticket.products) {
    try {
      // If it's already an array (from form), use it directly
      if (Array.isArray(ticket.products)) {
        products = ticket.products;
        console.log('Using products array directly:', products);
      } else {
        // If it's a string, parse it as JSON
        products = JSON.parse(ticket.products);
        console.log('Parsed products from JSON string:', products);
      }
    } catch (error) {
      console.error('Failed to parse products JSON:', error);
      // Fallback to single product
      products = [{ quantity: ticket.quantity || 0, productName: ticket.productName || '', lotNumber: ticket.lotNumber || '' }];
      console.log('Using fallback single product:', products);
    }
  } else {
    // Fallback to single product
    products = [{ quantity: ticket.quantity || 0, productName: ticket.productName || '', lotNumber: ticket.lotNumber || '' }];
    console.log('Using fallback single product (no products field):', products);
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
  
  // Signature box (simplified)
  const signatureBoxHeight = 40; // Smaller height
  pdf.setDrawColor('#CCCCCC');
  pdf.rect(margin, yPosition, 100, signatureBoxHeight);
  
  // Add signature image if available (heavily compressed for MMS)
  if (ticket.signatureData && ticket.signatureData.trim() !== '') {
    try {
      // Create a canvas to heavily compress the signature
      const img = new Image();
      img.src = ticket.signatureData;
      
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });
      
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      // Very small signature for MMS
      const signatureWidth = 60;
      const signatureHeight = 20;
      
      canvas.width = signatureWidth * 2;
      canvas.height = signatureHeight * 2;
      
      // White background to reduce file size
      ctx!.fillStyle = 'white';
      ctx!.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw signature scaled down
      ctx!.drawImage(img, 0, 0, canvas.width, canvas.height);
      
      // Convert to very compressed JPEG
      const compressedSignature = canvas.toDataURL('image/jpeg', 0.1); // Extremely low quality
      
      pdf.addImage(
        compressedSignature,
        'JPEG',
        margin + 5,
        yPosition + 10,
        signatureWidth,
        signatureHeight,
        undefined,
        'FAST'
      );
      
      console.log('Compressed signature added successfully to PDF');
      
    } catch (error) {
      console.error('Signature error details:', error);
      pdf.setFont('helvetica', 'normal');
      pdf.setTextColor('#FF0000');
      pdf.text('Signature Error', margin + 5, yPosition + 15);
    }
  } else {
    pdf.setFont('helvetica', 'normal');
    pdf.text('No signature', margin + 5, yPosition + signatureBoxHeight / 2);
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
