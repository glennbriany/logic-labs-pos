# Stagyon POS

React + Vite POS for the Stagyon shop. Includes Supabase login, Stagyon membership verification, inventory display, serialized laptop receiving, quantity-tracked accessory stock receiving and adjustments, checkout, and sales history.

## Setup

1. Extract this folder.
2. Open it in VS Code.
3. Create `.env.local` in the project root with:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

4. In the VS Code PowerShell terminal run:

```powershell
npm.cmd install
npm.cmd run dev
```

5. Open the local URL Vite prints, usually `http://localhost:5173`.

Use the Supabase publishable key only. Never put a service-role or secret key in the browser app.

## Receiving stock

The Receive Stock page supports serialized products and quantity-tracked accessories. For serialized products, enter one real serial number per line, choose condition, optionally enter purchase cost and notes, then submit. The app calls the `receive_serialized_stock` RPC with `p_shop_code = STAGYON`.

For quantity-tracked accessories, enter the accessory name, quantity, optional purchase cost, and supplier reference. New accessories also require a selling price. Quantity receiving calls `receive_quantity_stock`; the Stock Adjustments page deducts available accessory quantities through `deduct_quantity_stock`. These Supabase RPCs must be installed and enforce shop permissions, reserved-stock protection, inventory updates, and stock movement/audit records server-side.

The Point of sale page loads available inventory and serialized units, then records sales through the `checkout_stagyon_sale` Supabase RPC. Sales history reads the `sales` and related `payments` tables. Install the RPC with server-side validation, authorization, stock locking, and transactional sale/payment/inventory updates before enabling checkout in production.
