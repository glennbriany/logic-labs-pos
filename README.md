# Logic Labs ERP & POS

An integrated retail management and Point of Sale system developed by Logic Labs, with an initial deployment focused on Stagyon shop operations.

The system is designed to help electronics retailers manage inventory, serialized laptops, sales, payments, employees and day-to-day shop operations through one platform.

## Project Overview

Logic Labs ERP & POS is a web-based retail management application built with React, Vite and Supabase.

The initial Stagyon implementation focuses on laptop and electronics retail, where accurate serial number tracking, stock control and transaction records are important.

## Application Screenshots

### Sign In
![Sign In](screenshots/signin.png)

### Overview Dashboard
![Overview](screenshots/overview.png)

### Sales Overview
![Sales Overview](screenshots/salesoverview.png)

### Reports Overview
![Reports Overview](screenshots/reportsoverview.png)

## Technology Stack

- Frontend: React 19
- Build Tool: Vite 7
- Language: JavaScript
- Backend: Supabase
- Database: PostgreSQL
- Authentication: Supabase Auth
- Backend Operations: Supabase RPC functions
- Serverless Functions: Supabase Edge Functions

## Core Features

### Inventory Management
- Product and inventory display.
- Serialized laptop stock receiving.
- Individual laptop serial number tracking.
- Quantity-based accessory stock receiving.
- Stock adjustments.
- Inventory movement records.

### Point of Sale
- Sales checkout workflow.
- Serialized inventory selection.
- Sales transaction recording.
- Payment records.
- Sales history.

### Employee and Access Management
- Supabase authentication.
- Shop membership verification.
- Shop-level access control.
- Employee invitation through a Supabase Edge Function.

### Backend and Database
- PostgreSQL database hosted on Supabase.
- Database functions for inventory receiving and sales operations.
- Server-side authorization and validation.
- Database migrations for schema and permission management.

## Architecture

The application uses a React frontend connected to Supabase.

Supabase provides authentication, PostgreSQL database services and backend operations. Database functions handle important operations such as receiving stock, adjusting inventory and processing sales.

The application separates browser-side functionality from privileged server-side operations. Supabase service-role credentials must remain server-side.

## Project Structure

```text
logic-labs-pos/
├── src/
│   ├── lib/
│   │   └── supabase.js
│   ├── App.jsx
│   ├── App.css
│   ├── main.jsx
│   └── styles.css
├── supabase/
│   ├── functions/
│   │   └── invite-shop-member/
│   ├── migrations/
│   └── config.toml
├── index.html
├── package.json
├── package-lock.json
└── README.md
```

## Local Development

### Requirements

- Node.js
- npm
- A Supabase project

### Installation

Clone the repository:

```bash
git clone https://github.com/glennbriany/logic-labs-pos.git
cd logic-labs-pos
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file in the project root:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Start the development server:

```bash
npm run dev
```

Open the local URL provided by Vite, usually:

```text
http://localhost:5173
```

## Supabase Configuration

The application requires a configured Supabase project.

Before using the complete stock and checkout workflows:

1. Configure the database schema.
2. Apply the required SQL migrations.
3. Install and configure the required database RPC functions.
4. Configure authentication and shop membership permissions.
5. Configure the Edge Function and its required secrets.
6. Verify Row Level Security and server-side authorization.

The service-role key must never appear in frontend environment variables or browser code.

## Development Status

Logic Labs ERP & POS is under active development.

The Stagyon implementation provides the foundation for a broader retail management system. Additional ERP capabilities and operational improvements are being developed and tested.

## Engineering Focus

This project demonstrates practical software engineering work involving:

- Full-stack web application development.
- Database design and PostgreSQL.
- Authentication and access control.
- Inventory and serialized stock management.
- Transaction processing.
- Backend business logic.
- API and database integration.
- Retail workflow automation.

## Repository

GitHub: https://github.com/glennbriany/logic-labs-pos

**Developed by Logic Labs.**
