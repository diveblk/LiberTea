# LiberTea Software - Contact Book

A simple, polished internal sales tool for LiberTea Software, built with React and Express.

## Features
- **Customer Search**: Search by name with partial matching.
- **Detailed Profiles**: Complete customer contact information.
- **Order History**: View all past orders for any customer.
- **Lifetime Value**: Automatic calculation of customer lifetime spend.
- **Responsive Design**: Polished, tea-inspired UI optimized for desktop and tablet.

## Tech Stack
- **Frontend**: React, Tailwind CSS, Lucide icons, Motion (Framer Motion)
- **Backend**: Node.js, Express
- **Database**: SQLite (via better-sqlite3)

## Installation & Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Ensure Database File**:
   Ensure a valid `data.db` SQLite file is present in the project root.

3. **Run in Development**:
   ```bash
   npm run dev
   ```
   The application will be available at `http://localhost:3000`.

4. **Production Build**:
   ```bash
   npm run build
   npm start
   ```

## API Endpoints
- `GET /api/customers`: Search and list customers. Supports `?search=query` parameter.
- `GET /api/customers/:id`: Get detailed info for a specific customer.
- `GET /api/customers/:id/orders`: Get order history for a specific customer.

## Branding
The theme uses earthy tones (browns, creams) and fresh greens, inspired by the calming experience of brewing tea.
