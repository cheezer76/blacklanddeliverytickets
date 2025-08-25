import twilio from 'twilio';

if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_PHONE_NUMBER) {
  throw new Error("Twilio credentials must be set: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER");
}

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

interface SMSParams {
  to: string;
  message: string;
}

export async function sendSMS(params: SMSParams): Promise<boolean> {
  try {
    const message = await client.messages.create({
      body: params.message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: params.to
    });
    
    console.log('SMS sent successfully:', message.sid);
    return true;
  } catch (error) {
    console.error('Twilio SMS error:', error);
    return false;
  }
}

interface MMSParams {
  to: string;
  message: string;
  mediaUrl: string;
}

export async function sendMMS(params: MMSParams): Promise<{ success: boolean; error?: string }> {
  try {
    const message = await client.messages.create({
      body: params.message,
      mediaUrl: [params.mediaUrl], // Array format required for MMS
      from: process.env.TWILIO_PHONE_NUMBER,
      to: params.to
    });
    
    console.log('MMS sent successfully:', message.sid);
    return { success: true };
  } catch (error: any) {
    console.error('Twilio MMS error:', error);
    
    // Extract meaningful error message
    let errorMessage = 'Failed to send MMS';
    
    if (error.code === 21211) {
      errorMessage = 'Invalid phone number format or not a mobile number';
    } else if (error.code === 21608) {
      errorMessage = 'Phone number is not SMS/MMS capable';
    } else if (error.code === 21614) {
      errorMessage = 'Phone number cannot receive MMS messages';
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return { success: false, error: errorMessage };
  }
}

export function formatTicketSMS(ticketData: any): string {
  let products: string;
  
  try {
    // Try to parse products from JSON string if it exists
    if (ticketData.products && typeof ticketData.products === 'string') {
      const parsedProducts = JSON.parse(ticketData.products);
      products = parsedProducts.map((p: any, i: number) => 
        `${i + 1}. ${p.quantity}x ${p.productName} (${p.packageType}) - Lot: ${p.lotNumber}`
      ).join('\n');
    } else if (Array.isArray(ticketData.products)) {
      // Handle case where products is already an array
      products = ticketData.products.map((p: any, i: number) => 
        `${i + 1}. ${p.quantity}x ${p.productName} (${p.packageType}) - Lot: ${p.lotNumber}`
      ).join('\n');
    } else {
      // Fallback to single product fields for backward compatibility
      products = `1. ${ticketData.quantity}x ${ticketData.productName} - Lot: ${ticketData.lotNumber}`;
    }
  } catch (error) {
    console.error('Error parsing products for SMS:', error);
    // Fallback to single product fields
    products = `1. ${ticketData.quantity}x ${ticketData.productName} - Lot: ${ticketData.lotNumber}`;
  }

  return `🏴󠁵󠁳󠁴󠁸󠁿 Blackland Delivery Ticket

Ticket #: ${ticketData.ticketNumber}
Date: ${new Date(ticketData.deliveryDate).toLocaleDateString()}

From: ${ticketData.shippingFrom}
To: ${ticketData.shippingTo}

Products:
${products}

Status: ${ticketData.status}
${ticketData.comments ? `\nNotes: ${ticketData.comments}` : ''}

Thank you for choosing Blackland Delivery!`;
}

export function formatPDFLinkSMS(ticketData: any, pdfLink: string): string {
  return `🏴󠁵󠁳󠁴󠁸󠁿 Blackland Delivery Ticket

Ticket #: ${ticketData.ticketNumber}
Date: ${new Date(ticketData.deliveryDate).toLocaleDateString()}

Your delivery ticket is ready!

📄 View/Download PDF: ${pdfLink}

From: ${ticketData.shippingFrom}
To: ${ticketData.shippingTo}
Status: ${ticketData.status}

Thank you for choosing Blackland Delivery!`;
}

export function formatMMSMessage(ticketData: any): string {
  return `🏴󠁵󠁳󠁴󠁸󠁿 Blackland Delivery Ticket

Ticket #: ${ticketData.ticketNumber}
Date: ${new Date(ticketData.deliveryDate).toLocaleDateString()}

📄 PDF Attachment: Complete delivery ticket with signature

From: ${ticketData.shippingFrom}
To: ${ticketData.shippingTo}
Status: ${ticketData.status}

Thank you for choosing Blackland Delivery!`;
}