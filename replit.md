# Blackland Delivery Ticket Management System

## Overview

This is a modern web application for managing delivery tickets built with React, Express, and PostgreSQL. The application features a mobile-first design using the "Blackland Delivery" brand theme with Texas flag colors (blue, red, white) and provides functionality for creating, viewing, and managing delivery tickets with digital signatures.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite for fast development and optimized builds
- **UI Library**: shadcn/ui components with Radix UI primitives
- **Styling**: Tailwind CSS with custom theme variables
- **State Management**: TanStack Query (React Query) for server state
- **Routing**: Wouter for lightweight client-side routing
- **Forms**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ES modules
- **Database ORM**: Drizzle ORM with PostgreSQL
- **Database Provider**: Neon Database (serverless PostgreSQL)
- **Session Storage**: PostgreSQL-backed sessions using connect-pg-simple
- **Development**: Hot reloading with Vite integration

### Mobile-First Design
- Responsive design optimized for mobile devices
- Touch-friendly interface with signature canvas
- Progressive Web App capabilities
- Custom "Blackland Delivery" brand theme with Texas flag colors (blue, red, white)

## Key Components

### Database Schema
- **Users Table**: Basic user authentication (id, username, password)
- **Delivery Tickets Table**: Core delivery data including:
  - Ticket metadata (number, date, status)
  - Shipping information (from/to locations)
  - Product details (name, quantity, lot number)
  - Digital signature data
  - Google Drive integration fields

### API Endpoints
- `GET /api/tickets` - Retrieve all delivery tickets
- `GET /api/tickets/:id` - Get specific ticket by ID
- `POST /api/tickets` - Create new delivery ticket
- `PUT /api/tickets/:id` - Update existing ticket
- `DELETE /api/tickets/:id` - Delete ticket

### Core Features
- **Digital Signature Canvas**: HTML5 canvas-based signature capture
- **PDF Generation**: Client-side ticket PDF creation
- **Google Drive Integration**: Automatic ticket upload (configured but not fully implemented)
- **Form Validation**: Zod schemas for type-safe data validation
- **Real-time Updates**: Optimistic updates with React Query

## Data Flow

1. **Ticket Creation**: User fills form → Client validation → API request → Database storage → UI update
2. **Signature Capture**: Canvas drawing → Base64 encoding → Form integration → Database storage
3. **Ticket Preview**: Form data → Preview modal → PDF generation → Google Drive upload
4. **History View**: Database query → React Query cache → Filtered display

## External Dependencies

### Database
- **Neon Database**: Serverless PostgreSQL hosting
- **Drizzle Kit**: Database migrations and schema management
- **Connection**: Uses DATABASE_URL environment variable

### UI Components
- **Radix UI**: Accessible component primitives
- **Tailwind CSS**: Utility-first styling
- **Lucide Icons**: Icon library
- **Custom Theme**: Dragon green (#2D7D32) and fire orange (#FF6F00)

### Development Tools
- **Replit Integration**: Development environment with cartographer plugin
- **ESBuild**: Fast JavaScript bundling for production
- **TypeScript**: Type safety across frontend and backend

## Deployment Strategy

### Development
- Runs on Replit with hot reloading
- Vite dev server for frontend
- Express server with TypeScript compilation
- Database migrations via Drizzle Kit

### Production Build
- Frontend: Vite build to `dist/public`
- Backend: ESBuild bundle to `dist/index.js`
- Static file serving through Express
- Environment variables for database connection

### Database Management
- Schema defined in `shared/schema.ts`
- Migrations stored in `./migrations`
- Push changes with `npm run db:push`
- Supports both development and production environments

### Key Configuration Files
- `drizzle.config.ts`: Database configuration
- `vite.config.ts`: Frontend build configuration
- `tsconfig.json`: TypeScript compilation settings
- `tailwind.config.ts`: Styling configuration

## Recent Changes: Latest modifications with dates

### August 5, 2025
- **MMS PDF Delivery**: Successfully implemented complete MMS functionality to send PDF tickets directly to customers
- **Phone Number Simplification**: Removed country code requirement - accepts any US phone format and auto-formats for Twilio
- **PDF Size Optimization**: Aggressive compression reduces PDFs from 600KB+ to under 20KB for MMS compatibility
- **Twilio Account Upgrade**: Updated credentials for upgraded Twilio account with MMS capabilities
- **Express Payload Limits**: Increased server limits to 10MB to handle base64 PDF data
- **Production Testing**: MMS successfully sends PDF attachments with message ID tracking
- **User Experience**: Purple "Send PDF" button with simple phone input - no formatting requirements

### August 4, 2025
- **SMS Text Messaging**: Added complete SMS functionality using Twilio integration
- **Text Ticket Button**: Added orange "Text Ticket" button that automatically saves tickets before sending SMS
- **Professional SMS Format**: SMS messages include ticket number, date, shipping details, product list, and Angry Dragon branding
- **Smart Ticket Creation**: Both SMS and Google Drive upload now automatically create tickets if not already saved
- **Error Handling**: Fixed JSON parsing issues for products field and added proper Twilio error reporting
- **Mobile-First SMS Dialog**: Clean popup interface for entering phone numbers with format examples

### July 25, 2025
- **Hierarchical Folder Browser**: Implemented full folder tree navigation for Google Drive integration
- **Shared Folder Support**: Added complete support for folders shared with user, not just owned folders
- **Enhanced Folder Organization**: Created separate sections for "My Folders" vs "Shared with Me" with visual distinction
- **Breadcrumb Navigation**: Added full path display showing exact folder location (My Drive > 2025 > Deliveries)
- **Custom Ticket Naming**: Successfully tested custom naming feature (e.g., "4809.pdf", "test ticket.pdf")
- **Deep Folder Navigation**: Confirmed ability to navigate multiple levels deep and upload to nested subfolders
- **Production Ready**: All Google Drive features tested and working for team deployment

### July 22, 2025
- **Multiple Products Feature**: Added support for multiple products per delivery ticket
- **Product Fields Enhanced**: Each product now includes Quantity, Product Name, Package Type, and Lot Number
- **PDF Layout Improved**: Products display in organized sections with proper field ordering and alignment
- **UI Enhancements**: Green styling for Add Product and Google Drive sign-in buttons
- **Dynamic PDF Generation**: PDFs only show actual products added (no blank lines)
- **Signature Handling**: Enhanced signature capture and rendering in PDFs

### July 21, 2025
- **Google Drive Integration Completed**: Successfully implemented OAuth2 authentication using Google Identity Services (GIS)
- **Real File Upload Working**: Delivery tickets now upload as PDFs directly to user's Google Drive
- **Mobile UI Optimized**: Black text in input fields for better readability on mobile devices
- **Authentication Flow**: Added sign-in button and proper OAuth flow with Google Client ID integration
- **Testing Confirmed**: User successfully created ticket, signed into Google Drive, and uploaded PDF file