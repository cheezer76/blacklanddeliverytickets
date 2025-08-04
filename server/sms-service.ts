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

export function formatTicketSMS(ticketData: any): string {
  const products = ticketData.products?.map((p: any, i: number) => 
    `${i + 1}. ${p.quantity}x ${p.productName} (${p.packageType}) - Lot: ${p.lotNumber}`
  ).join('\n') || `${ticketData.quantity}x ${ticketData.productName} - Lot: ${ticketData.lotNumber}`;

  return `🐉 Angry Dragon Delivery Ticket

Ticket #: ${ticketData.ticketNumber}
Date: ${new Date(ticketData.deliveryDate).toLocaleDateString()}

From: ${ticketData.shippingFrom}
To: ${ticketData.shippingTo}

Products:
${products}

Status: ${ticketData.status}
${ticketData.comments ? `\nNotes: ${ticketData.comments}` : ''}

Thank you for choosing Angry Dragon Deliveries!`;
}