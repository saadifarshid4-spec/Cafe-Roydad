# Supabase database

Project ref: `aubensrvvnzkewjitcaz`

## Applied migrations

- `20261220204855_create_cafe_management_schema` — base cafe tables and initial policies.
- `20261221084428_secure_cafe_app_and_persist_settings` — private role-check helpers, hardened RLS policies, cafe settings, order RPCs, and first-admin bootstrap.
- `20261221084439_remove_redundant_unique_indexes` — removes duplicate indexes; the original unique constraints remain.
- `20261221084658_restrict_catalog_inventory_and_payment_roles` — limits catalog edits to administrators, inventory edits to administrators/kitchen, and payments to administrators/waiters.

## Public schema

The database contains profiles, categories, products, cafe_tables, orders, order_items, payments, inventory_items, inventory_movements, expenses, employees, attendance, payroll, and cafe_settings.

RLS is enabled on every public table. Anonymous visitors can only read active categories and available products. Authenticated customers can read their own orders and create their own takeaway orders. Staff and administrators have the relevant operational permissions; payroll, employee records, expenses, settings, and user-role administration are restricted to administrators.

Role helper functions live in the non-exposed `private` schema. The two order RPCs run as invokers, so table permissions and RLS still apply.

## First administrator

The auth user trigger assigns the administrator role to the first registered account only when no administrator exists. Later registrations receive the customer role. Register and confirm the owner's account before sharing a public deployment URL.

Never place a Supabase secret/service-role key in the browser or repository. The frontend uses only the public publishable key; RLS is the security boundary.
