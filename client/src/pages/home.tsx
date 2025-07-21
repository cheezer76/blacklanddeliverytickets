import { useState } from "react";
import { Link } from "wouter";
import { CloudRainWind, HistoryIcon, MenuIcon } from "lucide-react";
import { DeliveryForm } from "@/components/delivery-form";
import { TicketPreview } from "@/components/ticket-preview";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import type { DeliveryTicket } from "@shared/schema";

export default function Home() {
  const [previewTicket, setPreviewTicket] = useState<any>(null);

  const { data: recentTickets, isLoading } = useQuery({
    queryKey: ["/api/tickets"],
    select: (data: DeliveryTicket[]) => data.slice(0, 3),
  });

  const handlePreviewTicket = (ticketData: any) => {
    setPreviewTicket(ticketData);
  };

  const closePreview = () => {
    setPreviewTicket(null);
  };

  return (
    <>
      {/* Header */}
      <header className="dragon-card shadow-lg sticky top-0 z-50">
        <div className="max-w-md mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-dragon-green rounded-full flex items-center justify-center">
                <CloudRainWind className="text-fire-orange text-xl" size={24} />
              </div>
              <div>
                <h1 className="text-lg font-bold text-light-cream">ANGRY DRAGON</h1>
                <p className="text-xs fire-orange font-semibold">DELIVERY</p>
              </div>
            </div>
            <Link href="/history">
              <Button variant="ghost" size="icon" className="text-light-cream hover:text-fire-orange">
                <HistoryIcon size={20} />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-md mx-auto px-4 pb-6">
        
        {/* Status Bar */}
        <div className="mt-6 dragon-card rounded-lg p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-dragon-green rounded-full animate-pulse"></div>
              <span className="text-sm font-medium text-light-cream">Ready to Create Ticket</span>
            </div>
            <Link href="/history">
              <Button variant="ghost" size="sm" className="text-fire-orange hover:text-yellow-400">
                <HistoryIcon size={16} />
              </Button>
            </Link>
          </div>
        </div>

        {/* Delivery Form */}
        <DeliveryForm onPreview={handlePreviewTicket} />

        {/* Recent Tickets */}
        <div className="mt-8 dragon-card rounded-lg shadow-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-600">
            <h3 className="text-lg font-semibold text-light-cream flex items-center">
              <HistoryIcon className="mr-2 fire-orange" size={20} />
              Recent Tickets
            </h3>
          </div>
          
          {isLoading ? (
            <div className="p-4">
              <p className="text-gray-400 text-center">Loading recent tickets...</p>
            </div>
          ) : !recentTickets || recentTickets.length === 0 ? (
            <div className="p-4">
              <p className="text-gray-400 text-center">No tickets created yet</p>
            </div>
          ) : (
            <div>
              {recentTickets.map((ticket) => (
                <div key={ticket.id} className="p-4 border-b border-gray-700 last:border-b-0">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium text-light-cream">{ticket.productName}</p>
                      <p className="text-sm text-gray-400 mt-1">
                        Delivered to: {ticket.shippingTo}
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(ticket.createdAt).toLocaleDateString()} - {new Date(ticket.createdAt).toLocaleTimeString()}
                      </p>
                    </div>
                    <div className="flex flex-col items-end space-y-1">
                      <span className={`text-white text-xs px-2 py-1 rounded-full ${
                        ticket.status === 'completed' ? 'bg-dragon-green' : 'bg-gray-600'
                      }`}>
                        {ticket.status === 'completed' ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Ticket Preview Modal */}
      {previewTicket && (
        <TicketPreview ticket={previewTicket} onClose={closePreview} />
      )}
    </>
  );
}
