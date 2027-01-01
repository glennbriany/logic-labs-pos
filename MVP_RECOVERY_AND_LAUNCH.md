# Stagyon MVP launch and recovery runbook

## Scope decisions

- The POS stores product identifiers, serial numbers and technical specifications. Product photographs remain in the separate catalogue application.
- Existing product and serial records are retained. Do not re-import them.
- Product catalogue edits are Owner/Manager only. Purchase-cost reconciliation is Owner/Manager/Accountant.
- Stock taking uses physical counts, barcode/serial scanning and independent approval.
- A stock-count submitter cannot approve their own count.

## Current MVP modules

- Retail checkout, sales history, customers and payment recording.
- Product catalogue, serialized and quantity stock, stock receiving and adjustments.
- Procurement, suppliers, purchase orders, goods received, supplier invoices and supplier payments.
- Returns and Workshop.
- Documents and reports.
- Finance Centre, opening balances, general ledger, financial statements, expenses and payroll.
- Product Editor, Inventory Cost Reconciliation, Business Settings and Physical Stock Taking.

## Employee accounts

The Owner, Accountant and Technician roles are active in the connected Stagyon shop. No Manager membership is currently active. The Manager role is supported by the existing employee invitation workflow. An Owner should invite the Manager using the Manager role and the employee's real email address. The new Manager can then sign in through the normal invitation and password setup flow.

## Opening balances and inventory costing

Before relying on the Balance Sheet:

1. Open Finance Centre, then Capital & Opening Balances.
2. Enter the opening cash, bank, mobile money, inventory at purchase cost, customer receivables, equipment, supplier liabilities, loans and owner capital.
3. Reconcile the opening figures against physical cash counts, bank statements, mobile-money statements and stock records.
4. Submit and approve the opening position. Keep the supporting evidence.
5. Open Inventory, then Cost Reconciliation. Enter the actual historical purchase cost for each product and each serialized laptop where unit costs differ.
6. Do not use selling price as purchase cost. Keep supplier invoices or acquisition records as the evidence.

The live Stagyon catalogue currently has 67 active product records. The latest check found 66 without a default purchase cost, and all 6 serialized unit records without an individual unit cost. These are input tasks, not missing-product imports. Product images are outside this POS.

## Supplier setup

1. Open Procurement, then Suppliers.
2. Register each real supplier with its correct name and contact details.
3. Create a purchase order with products, quantities and actual unit purchase costs.
4. Mark the purchase order as sent.
5. Receive the goods. Enter one serial number for each accepted serialized device. Count quantity-tracked accessories.
6. Match the supplier's invoice. Stagyon creates its own internal reference while preserving the supplier's original invoice number.
7. Record full or partial payments and check the supplier balance.

Do not register smoke-test suppliers in live records. CI tests run in a transaction and roll back.

## Physical stock taking

1. An Owner, Manager or Accountant opens a Stock Taking session for the shop.
2. Counters scan or type each laptop serial number. They do not see expected quantities.
3. Counters enter physical counts for each quantity-tracked accessory.
4. The system flags missing serials, extra registered serials and unknown serials.
5. An Owner or Manager reviews the variance report. The person who submitted the count cannot approve it.
6. Unknown or unexpected serials must first be reconciled through the proper receiving or returns workflow.
7. Approved quantity variances create stock movements. Approved missing serialized units are written off with an audit reason.

The stocktake feature currently takes a shop-wide snapshot. It does not yet split one stocktake across separate shop locations.

## GitHub Actions backup configuration

The Supabase organization is currently on the Free plan. Supabase does not provide automatic daily database backups or point-in-time recovery on this plan. This repository includes an encrypted, nightly backup workflow. The workflow is not active until the following repository Actions secrets are added.

- `STAGYON_DATABASE_URL`: PostgreSQL connection string from Supabase Project Settings, Database. Use a connection mode supported by database dumps, not a transaction-mode pooler.
- `STAGYON_SUPABASE_URL`: The project API URL.
- `STAGYON_SERVICE_ROLE_KEY`: The Supabase service-role secret key. Store this only as a GitHub Actions secret. Never put it in frontend environment variables or source code.
- `STAGYON_BACKUP_AGE_RECIPIENT`: The public age recipient string.

Create an encryption key on a trusted computer:

```powershell
age-keygen -o stagyon-backup-private.txt
age-keygen -y stagyon-backup-private.txt
```

Copy only the public `age1...` value into the `STAGYON_BACKUP_AGE_RECIPIENT` GitHub secret. Keep `stagyon-backup-private.txt` offline in a secure location. Do not commit either key to GitHub.

The scheduled workflow runs nightly at 23:17 Kampala time. It exports database roles, public/private schema and data, Storage objects, and limited Auth account recovery metadata. It encrypts the archive and uploads a GitHub Actions artifact for 30 days. Download a copy periodically and store it in a separate secure location for long-term retention.

The database CLI dump excludes Supabase-managed Auth and Storage schemas. Storage object files are exported separately. Auth metadata is retained for account recovery, but passwords are not exported. A full replacement-project recovery requires re-inviting Auth users and mapping their new account IDs to the restored staff and profile records. Re-apply this repository's migrations to recreate Storage buckets and access policies before restoring the Storage objects.

## Download and decrypt a backup

1. Open the repository's Actions tab.
2. Open a successful Stagyon encrypted daily backup run.
3. Download the artifact named `stagyon-encrypted-backup-...`.
4. Verify the checksum, then decrypt using the offline private age key.

```powershell
Get-FileHash .\stagyon-backup.tar.gz.age -Algorithm SHA256
age --decrypt -i .\stagyon-backup-private.txt -o .\stagyon-backup.tar.gz .\stagyon-backup.tar.gz.age
tar -xzf .\stagyon-backup.tar.gz
```

The extracted archive contains roles, schema, data, Storage files, Auth recovery metadata and the source commit used for that backup.

## Recovery procedure

1. Create or select a replacement Supabase project. Do not test restoration against the live Stagyon database.
2. Restore the database schema using the versioned migrations in this repository, or use the encrypted schema dump as a recovery reference.
3. Recreate staff Auth accounts from the saved email and identity metadata. Set new passwords through secure invitation or password-reset flows. Do not copy password hashes.
4. Create an old-user-ID to new-user-ID mapping. Apply the mapping to restored profile, membership, created-by, approved-by and other user-reference columns before opening the application.
5. Restore public/private data only after the schema and Auth references are ready.
6. Re-apply the repository migrations that configure Storage bucket access policies. Run `node scripts/restore-stagyon-storage.mjs backup/storage` with the replacement project's URL and service-role secret.
7. Verify Owner, Manager, Accountant and Technician access. Check stock balances, serial history, outstanding invoices, opening balances and financial statements.
8. Run the rollback-only database smoke test and the manual operating checklist before reconnecting staff to the recovered system.

A restore to a replacement project has not yet been rehearsed end to end. Treat the first recovery drill as a pre-launch acceptance test.

## Automated checks

- Every push to main builds the Vite application.
- If the `STAGYON_DATABASE_URL` GitHub secret exists, main-branch CI runs `scripts/stagyon-mvp-smoke.sql`.
- The database smoke test covers product editing, purchase-cost correction, shop settings, stocktake scanning and approval, supplier purchase orders, goods receipt, supplier invoicing and partial supplier payment.
- All test data is rolled back.

## Manual acceptance before live use

- Sign in separately with Owner, Manager, Accountant and Technician accounts.
- Complete a cash sale, a bank payment, a mobile-money payment, a partial payment and a receipt print.
- Receive a serialized laptop with a real unique serial number and an accessory quantity.
- Sell a laptop and verify its serial history and stock movement.
- Process a return, refund and Workshop repair.
- Create a supplier, purchase order, goods receipt, invoice and partial supplier payment.
- Enter and approve an expense and a payroll record.
- Reconcile opening balances and verify the Balance Sheet, Profit & Loss and Cash Flow.
- Perform a physical stocktake, review variances and approve it with a different Owner/Manager.
- Correct a financial record and verify the approval and audit history.
- Close a test financial period and confirm ordinary edits are blocked.

## Production deployment

The repository currently has a production build workflow, but no hosting provider or production deployment target is configured in the repository. A successful Vite build is not the same as a deployed production site. Configure the chosen hosting provider, its production domain, environment variables and rollback procedure before directing shop staff to a live URL.
