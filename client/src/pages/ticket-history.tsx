import { Link } from "wouter";
import { ArrowLeft, ExternalLink, CloudRainWind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import type { DeliveryTicket } from "@shared/schema";

export default function TicketHistory() {
  const { data: tickets, isLoading, error } = useQuery<DeliveryTicket[]>({
    queryKey: ["/api/tickets"],
  });

  return (
    <>
      {/* Header */}
      <header className="dragon-card shadow-lg sticky top-0 z-50">
        <div className="max-w-md mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Link href="/">
                <Button variant="ghost" size="icon" className="text-light-cream hover:text-fire-orange">
                  <ArrowLeft size={20} />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg font-bold text-light-cream">Ticket History</h1>
                <p className="text-xs fire-orange font-semibold">ALL DELIVERIES</p>
              </div>
            </div>
            <div className="w-8 h-8 bg-dragon-green rounded-full flex items-center justify-center">
              <CloudRainWind className="text-fire-orange" size={16} />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-md mx-auto px-4 pb-6">
        
        {/* Statistics */}
        <div className="mt-6 grid grid-cols-2 gap-4">
          <Card className="dragon-card">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold dragon-green">
                {tickets ? tickets.length : 0}
              </div>
              <div className="text-sm text-gray-400">Total Tickets</div>
            </CardContent>
          </Card>
          
          <Card className="dragon-card">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold fire-orange">
                {tickets ? tickets.filter((t: DeliveryTicket) => t.status === 'completed').length : 0}
              </div>
              <div className="text-sm text-gray-400">Completed</div>
            </CardContent>
          </Card>
        </div>

        {/* Tickets List */}
        <div className="mt-6">
          {isLoading ? (
            <Card className="dragon-card">
              <CardContent className="p-6 text-center">
                <p className="text-gray-400">Loading tickets...</p>
              </CardContent>
            </Card>
          ) : error ? (
            <Card className="dragon-card">
              <CardContent className="p-6 text-center">
                <p className="text-red-400">Failed to load tickets</p>
              </CardContent>
            </Card>
          ) : !tickets || tickets.length === 0 ? (
            <Card className="dragon-card">
              <CardContent className="p-6 text-center">
                <p className="text-gray-400">No delivery tickets found</p>
                <Link href="/">
                  <Button className="btn-dragon-primary mt-4">
                    Create Your First Ticket
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {tickets.map((ticket: DeliveryTicket) => (
                <Card key={ticket.id} className="dragon-card">
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-light-cream font-medium">
                          {ticket.productName}
                        </CardTitle>
                        <p className="text-sm text-gray-400">
                          Ticket #{ticket.ticketNumber}
                        </p>
                      </div>
                      <span className={`text-white text-xs px-2 py-1 rounded-full ${
                        ticket.status === 'completed' ? 'bg-dragon-green' : 'bg-gray-600'
                      }`}>
                        {ticket.status === 'completed' ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-2 text-sm">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-gray-400">Date:</p>
                          <p className="text-light-cream">{ticket.deliveryDate}</p>
                        </div>
                        <div>
                          <p className="text-gray-400">Quantity:</p>
                          <p className="text-light-cream">{ticket.quantity}</p>
                        </div>
                      </div>
                      
                      <div>
                        <p className="text-gray-400">From:</p>
                        <p className="text-light-cream">{ticket.shippingFrom}</p>
                      </div>
                      
                      <div>
                        <p className="text-gray-400">To:</p>
                        <p className="text-light-cream">{ticket.shippingTo}</p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-gray-400">Lot Number:</p>
                          <p className="text-light-cream">{ticket.lotNumber}</p>
                        </div>
                        <div>
                          <p className="text-gray-400">Drive Upload:</p>
                          <p className={ticket.uploadedToDrive ? 'text-dragon-green' : 'text-gray-400'}>
                            {ticket.uploadedToDrive ? 'Yes' : 'No'}
                          </p>
                        </div>
                      </div>
                      
                      {ticket.comments && (
                        <div>
                          <p className="text-gray-400">Comments:</p>
                          <p className="text-light-cream">{ticket.comments}</p>
                        </div>
                      )}
                    </div>
                    
                    <div className="mt-4 text-xs text-gray-500">
                      Created: {new Date(ticket.createdAt).toLocaleString()}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
