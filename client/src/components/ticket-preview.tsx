import { X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TicketPreviewProps {
  ticket: any;
  onClose: () => void;
}

export function TicketPreview({ ticket, onClose }: TicketPreviewProps) {
  const handleFinalizeTicket = () => {
    // This would be handled by the parent component
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-4">
      <div className="dragon-card rounded-lg shadow-2xl w-full max-w-md max-h-screen overflow-y-auto">
        <div className="bg-dragon-green px-4 py-3 flex justify-between items-center">
          <h2 className="text-lg font-bold text-white">Delivery Ticket Preview</h2>
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:text-gray-300"
            onClick={onClose}
          >
            <X size={20} />
          </Button>
        </div>
        
        <CardContent className="p-4 space-y-4">
          <div className="text-center border-b border-gray-600 pb-4">
            <h3 className="text-lg font-bold text-light-cream">ANGRY DRAGON DELIVERY</h3>
            <p className="text-sm text-gray-400">Delivery Confirmation Ticket</p>
            <p className="text-xs text-gray-500 mt-2">
              Ticket #ADD-{new Date().getFullYear()}-{String(Math.floor(Math.random() * 1000)).padStart(3, '0')}
            </p>
          </div>
          
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-gray-400">Date:</label>
                <p className="text-light-cream font-medium">{ticket.deliveryDate}</p>
              </div>
              <div>
                <label className="text-gray-400">Quantity:</label>
                <p className="text-light-cream font-medium">{ticket.quantity} units</p>
              </div>
            </div>
            
            <div>
              <label className="text-gray-400">From:</label>
              <p className="text-light-cream font-medium">{ticket.shippingFrom}</p>
            </div>
            
            <div>
              <label className="text-gray-400">To:</label>
              <p className="text-light-cream font-medium">{ticket.shippingTo}</p>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-gray-400">Product:</label>
                <p className="text-light-cream font-medium">{ticket.productName}</p>
              </div>
              <div>
                <label className="text-gray-400">Lot Number:</label>
                <p className="text-light-cream font-medium">{ticket.lotNumber}</p>
              </div>
            </div>
            
            {ticket.comments && (
              <div>
                <label className="text-gray-400">Comments:</label>
                <p className="text-light-cream">{ticket.comments}</p>
              </div>
            )}
            
            <div className="border-t border-gray-600 pt-3">
              <label className="text-gray-400">Customer Signature:</label>
              <div className="bg-gray-100 rounded mt-2 h-20 flex items-center justify-center overflow-hidden">
                {ticket.signatureData ? (
                  <img 
                    src={ticket.signatureData} 
                    alt="Customer Signature" 
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <span className="text-gray-500 text-sm">No signature captured</span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
        
        <div className="px-4 pb-4">
          <Button 
            className="btn-dragon-primary w-full px-6 py-3"
            onClick={handleFinalizeTicket}
          >
            <Check className="mr-2" size={16} />
            Complete & Upload Ticket
          </Button>
        </div>
      </div>
    </div>
  );
}
