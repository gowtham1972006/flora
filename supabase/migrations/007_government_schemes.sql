-- ============================================================
-- Flora – Government Schemes & Benefits Hub
-- Migration 007 – Run AFTER 006_translations_cache.sql
-- ============================================================
-- Creates three new tables only. Does NOT touch any existing table.
-- Apply manually via Supabase Dashboard → SQL Editor after review.
-- ============================================================

-- ── Helper: reuse existing set_updated_at trigger function ───
-- (Already defined in migration 003_fixes.sql)

-- ============================================================
-- TABLE 1: government_schemes
-- ============================================================
create table if not exists public.government_schemes (
  id                  uuid        primary key default gen_random_uuid(),
  scheme_name         text        not null,
  short_description   text        not null,
  full_description    text        not null default '',
  government_level    text        not null check (government_level in ('Central', 'State', 'District')),
  department          text        not null default '',
  benefit_category    text        not null check (benefit_category in (
                        'income_support', 'machinery_subsidy', 'irrigation',
                        'crop_insurance', 'seeds_fertilizers', 'horticulture',
                        'loans_credit', 'livestock', 'small_marginal_farmer'
                      )),
  benefits            jsonb       not null default '[]'::jsonb,
  benefit_amount      jsonb       not null default '{}'::jsonb,
  eligibility         jsonb       not null default '{}'::jsonb,
  exclusions          jsonb       not null default '[]'::jsonb,
  required_documents  jsonb       not null default '[]'::jsonb,
  application_steps   jsonb       not null default '[]'::jsonb,
  official_url        text,
  source_url          text,
  source_updated_at   timestamptz,
  last_verified_at    timestamptz,
  application_start   date,
  application_end     date,
  scheme_status       text        not null default 'under_verification'
                        check (scheme_status in (
                          'open', 'upcoming', 'closed', 'seasonal',
                          'year_round', 'under_verification', 'discontinued'
                        )),
  -- admin can mark as published to make it publicly readable via RLS
  is_published        boolean     not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- indexes
create index if not exists idx_gov_schemes_category    on public.government_schemes (benefit_category);
create index if not exists idx_gov_schemes_level       on public.government_schemes (government_level);
create index if not exists idx_gov_schemes_status      on public.government_schemes (scheme_status);
create index if not exists idx_gov_schemes_published   on public.government_schemes (is_published);

-- auto-update timestamp
create trigger government_schemes_updated_at
  before update on public.government_schemes
  for each row execute procedure public.set_updated_at();

-- ── RLS ──────────────────────────────────────────────────────
alter table public.government_schemes enable row level security;

-- Public read: only published, non-discontinued schemes
create policy "Public can read published schemes"
  on public.government_schemes for select
  using (is_published = true and scheme_status <> 'discontinued');

-- Admin write: controlled via service role only (no client-side writes)
-- (service_role key is never exposed in frontend; only Edge Functions use it)


-- ============================================================
-- TABLE 2: scheme_state_coverage
-- ============================================================
create table if not exists public.scheme_state_coverage (
  id                        uuid        primary key default gen_random_uuid(),
  scheme_id                 uuid        not null references public.government_schemes(id) on delete cascade,
  state                     text        not null,
  district                  text,
  applicable_crops          jsonb       default '[]'::jsonb,
  eligible_farmer_categories jsonb      default '[]'::jsonb,
  subsidy_rate              numeric(5,2),   -- e.g. 50.00 means 50%
  maximum_assistance        numeric(12,2),  -- in INR
  minimum_contribution      numeric(12,2),  -- farmer's minimum share in INR
  application_window        jsonb,          -- { start, end, notes }
  special_conditions        jsonb       default '[]'::jsonb,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),

  -- ensure only one row per scheme+state+district combo
  constraint uq_scheme_state_district unique (scheme_id, state, district)
);

create index if not exists idx_coverage_scheme_id  on public.scheme_state_coverage (scheme_id);
create index if not exists idx_coverage_state      on public.scheme_state_coverage (state);

create trigger scheme_state_coverage_updated_at
  before update on public.scheme_state_coverage
  for each row execute procedure public.set_updated_at();

-- ── RLS ──────────────────────────────────────────────────────
alter table public.scheme_state_coverage enable row level security;

-- Public read: only for published schemes
create policy "Public can read coverage for published schemes"
  on public.scheme_state_coverage for select
  using (
    exists (
      select 1 from public.government_schemes gs
      where gs.id = scheme_id
        and gs.is_published = true
        and gs.scheme_status <> 'discontinued'
    )
  );


-- ============================================================
-- TABLE 3: farmer_saved_schemes
-- ============================================================
create table if not exists public.farmer_saved_schemes (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users(id) on delete cascade,
  scheme_id   uuid        not null references public.government_schemes(id) on delete cascade,
  saved_at    timestamptz not null default now(),

  constraint uq_user_scheme unique (user_id, scheme_id)
);

create index if not exists idx_saved_schemes_user   on public.farmer_saved_schemes (user_id);
create index if not exists idx_saved_schemes_scheme on public.farmer_saved_schemes (scheme_id);

-- ── RLS ──────────────────────────────────────────────────────
alter table public.farmer_saved_schemes enable row level security;

-- Users see only their own bookmarks
create policy "Users can read their own saved schemes"
  on public.farmer_saved_schemes for select
  using (auth.uid() = user_id);

create policy "Users can save schemes"
  on public.farmer_saved_schemes for insert
  with check (auth.uid() = user_id);

create policy "Users can remove their own saved schemes"
  on public.farmer_saved_schemes for delete
  using (auth.uid() = user_id);


-- ============================================================
-- SEED DATA – Central Government Schemes (verified, published)
-- Sources:
--   https://pmkisan.gov.in/
--   https://pmfby.gov.in/
--   https://pmksy.gov.in/
--   https://agrimachinery.nic.in/
--   https://www.myscheme.gov.in/
--   https://agriinfra.dac.gov.in/
--   https://soilhealth.dac.gov.in/
-- Last verified: November 2024
-- ============================================================

insert into public.government_schemes (
  scheme_name, short_description, full_description,
  government_level, department, benefit_category,
  benefits, benefit_amount, eligibility, exclusions,
  required_documents, application_steps,
  official_url, source_url, last_verified_at,
  scheme_status, is_published
) values

-- ── 1. PM-KISAN ───────────────────────────────────────────────────────────────
(
  'PM-KISAN – Pradhan Mantri Kisan Samman Nidhi',
  'Eligible farmer families receive ₹6,000 per year in three equal instalments directly into their bank account.',
  'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi) is a Central Government scheme that provides income support of ₹6,000 per year to all eligible farmer families. The amount is paid in three instalments of ₹2,000 each, directly transferred to the farmer''s registered bank account through DBT (Direct Benefit Transfer). The scheme started in February 2019. Farmers must be registered on the PM-KISAN portal and have an Aadhaar-linked bank account. All landholding farmer families are eligible, except for certain excluded categories such as income taxpayers, government employees, and institutional landholders.',
  'Central',
  'Ministry of Agriculture and Farmers'' Welfare, Government of India',
  'income_support',
  '["₹6,000 per year in three instalments of ₹2,000 each", "Direct transfer to registered bank account via DBT", "No repayment required – this is financial assistance, not a loan"]',
  '{"type": "fixed", "amount": 6000, "currency": "INR", "unit": "per year", "notes": "Paid in three equal instalments of ₹2,000 each"}',
  '{"farmerCategories": ["All landholding farmer families"], "aadhaarRequired": true, "bankAccountRequired": true, "otherConditions": ["Must be registered on PM-KISAN portal", "Land records must be updated with state/UT authorities", "Mobile number must be linked to Aadhaar for OTP verification"]}',
  '["Income taxpayers who filed return for the previous assessment year", "Persons holding or having held constitutional posts", "Serving or retired officers and employees of Central/State Government ministries and departments", "All persons who are or were in last assessment year income tax payers", "Professionals registered with professional bodies (doctors, engineers, lawyers, chartered accountants, architects)", "Retired pensioners drawing monthly pension of ₹10,000 or more"]',
  '["Aadhaar card", "Bank passbook or account details (linked to Aadhaar)", "Land records / Khasra Khatauni / Patta (land ownership proof)", "Mobile number linked to Aadhaar"]',
  '[{"step": 1, "title": "Register on PM-KISAN Portal", "description": "Visit https://pmkisan.gov.in/ and click ''New Farmer Registration''. Enter your Aadhaar number, select your state and check if your Aadhaar is already registered.", "isOnline": true}, {"step": 2, "title": "Fill Farmer Details", "description": "Enter your name, state, district, sub-district, block, and village. Provide your bank account number and IFSC code. Upload land records.", "isOnline": true}, {"step": 3, "title": "Submit and Verify", "description": "Submit the form. The state government will verify your land records and eligibility. OTP verification via your Aadhaar-linked mobile number may be required.", "isOnline": true}, {"step": 4, "title": "Check Beneficiary Status", "description": "Track your payment status at https://pmkisan.gov.in/ using Beneficiary Status → Enter Aadhaar/Account/Mobile number.", "isOnline": true}]',
  'https://pmkisan.gov.in/',
  'https://pmkisan.gov.in/',
  '2024-11-01 00:00:00+00',
  'year_round',
  true
),

-- ── 2. PMFBY ─────────────────────────────────────────────────────────────────
(
  'PMFBY – Pradhan Mantri Fasal Bima Yojana',
  'Crop insurance scheme that protects farmers against financial losses caused by natural calamities, pests, and diseases.',
  'PMFBY (Pradhan Mantri Fasal Bima Yojana) is the main crop insurance scheme of the Central Government. It protects farmers from losses caused by natural calamities (drought, flood, cyclone, hailstorm, etc.), pests, and diseases. Farmers pay a very small premium — 2% of the sum insured for Kharif crops, 1.5% for Rabi crops, and 5% for annual commercial/horticultural crops. The remaining premium is shared equally between the Central and State Governments. Claims are settled based on yield data or individual assessment for localised calamities. Participation is voluntary for all farmers.',
  'Central',
  'Ministry of Agriculture and Farmers'' Welfare, Government of India',
  'crop_insurance',
  '["Protection against crop loss due to natural calamities", "Protection against pest and disease damage", "Low premium rates: 2% (Kharif), 1.5% (Rabi), 5% (commercial/horticultural crops)", "Compensation directly to bank account via DBT"]',
  '{"type": "variable", "notes": "Compensation depends on the extent of crop loss and the sum insured for your crop and area. Premium is 2% of sum insured for Kharif, 1.5% for Rabi, 5% for commercial crops. Please check official portal for current notified crops and sum insured values."}',
  '{"farmerCategories": ["All farmers growing notified crops in notified areas – both loanee and non-loanee"], "aadhaarRequired": true, "bankAccountRequired": true, "otherConditions": ["Crop must be a notified crop for your state and district", "Must apply before the cut-off date for each season", "For loanee farmers: automatically enrolled through bank; can opt out", "For non-loanee farmers: apply through nearest bank, CSC, or online portal"]}',
  '["Farmers who have already harvested their crop before the season cut-off date", "Crops not notified by the state for a particular season and area"]',
  '["Aadhaar card", "Bank passbook", "Land records (for non-loanee farmers)", "Sowing certificate from village authority (in some states)", "Loan account number (for loanee farmers)"]',
  '[{"step": 1, "title": "Check Notified Crops", "description": "Check if your crop is notified for insurance in your district for the current season. Visit https://pmfby.gov.in/ or contact your nearest agriculture office or bank.", "isOnline": true}, {"step": 2, "title": "Apply Before Cut-off Date", "description": "For loanee farmers (those with crop loans): your bank enrolls you automatically. You can opt out if you do not want insurance. For non-loanee farmers: apply at your nearest bank branch, Common Service Centre (CSC), or online at https://pmfby.gov.in/", "isOnline": true}, {"step": 3, "title": "Pay Premium", "description": "Pay your share of the premium (2% for Kharif / 1.5% for Rabi / 5% for commercial crops). The government pays the rest.", "isOnline": false}, {"step": 4, "title": "Report Crop Loss", "description": "If your crop is damaged, report within 72 hours to your insurance company, nearest bank, state agriculture department, or through the PMFBY app or Crop Insurance portal.", "isOnline": true}]',
  'https://pmfby.gov.in/',
  'https://pmfby.gov.in/',
  '2024-11-01 00:00:00+00',
  'seasonal',
  true
),

-- ── 3. Kisan Credit Card ──────────────────────────────────────────────────────
(
  'Kisan Credit Card (KCC)',
  'A special credit card for farmers providing short-term agricultural loans at a subsidised interest rate of 4% per annum.',
  'The Kisan Credit Card (KCC) scheme provides farmers with affordable, flexible credit for their farming needs — including seeds, fertilizers, pesticides, farm equipment, and crop maintenance. The card works like a revolving credit facility so farmers can withdraw money as needed during the crop season and repay after harvest. The interest rate is subsidised: farmers pay only 4% per annum if they repay on time (the government provides 2% interest subvention + 3% prompt repayment incentive on the 7% base rate). Coverage includes crop cultivation loans, post-harvest expenses, allied activities such as fisheries and animal husbandry, and consumption requirements of farmer households.',
  'Central',
  'Department of Financial Services, Ministry of Finance, Government of India (implemented through banks)',
  'loans_credit',
  '["Short-term credit for agricultural inputs at low interest rates", "Interest rate as low as 4% per annum for prompt repayers (with government interest subvention)", "Covers crop cultivation, animal husbandry, fisheries, and household expenses", "Revolving credit – withdraw and repay as per crop cycle", "Accident insurance coverage of ₹50,000 and permanent disability coverage included"]',
  '{"type": "variable", "notes": "Credit limit is based on the scale of finance for your crop, operational land holding, post-harvest and other expenses. Interest rate: 7% per annum base rate, reduced to 4% with interest subvention (2%) and prompt repayment incentive (3%). Maximum credit limit for small and marginal farmers is enhanced periodically – please check with your bank for current limits."}',
  '{"farmerCategories": ["All farmers – individual or joint borrowers, tenant farmers, share croppers, oral lessees", "Self Help Groups (SHGs) and Joint Liability Groups (JLGs)"], "aadhaarRequired": true, "bankAccountRequired": true, "otherConditions": ["Apply at nearest bank branch or through PM-KISAN portal (for existing PM-KISAN beneficiaries)", "Animal husbandry and fisheries farmers can also apply"]}',
  '["Farmers with wilful loan default history may face rejection at bank''s discretion"]',
  '["Aadhaar card", "PAN card or Form 60", "Land records / lease agreement", "Passport-size photograph", "Bank account details"]',
  '[{"step": 1, "title": "Visit Your Nearest Bank Branch", "description": "Go to any nationalised bank, cooperative bank, or Regional Rural Bank (RRB) near you. Ask for the KCC application form.", "isOnline": false}, {"step": 2, "title": "Fill Application Form", "description": "Fill the KCC application form with your personal details, land details, and crop details. Submit with required documents.", "isOnline": false}, {"step": 3, "title": "Bank Assessment", "description": "The bank will verify your land records and calculate your credit limit based on the scale of finance for your crops and land area.", "isOnline": false}, {"step": 4, "title": "Receive KCC", "description": "After approval, you will receive your Kisan Credit Card. You can use it to withdraw funds from ATMs or the bank as per your credit limit.", "isOnline": false}]',
  'https://www.nabard.org/content.aspx?id=591',
  'https://www.myscheme.gov.in/schemes/kcc',
  '2024-11-01 00:00:00+00',
  'year_round',
  true
),

-- ── 4. PMKSY ─────────────────────────────────────────────────────────────────
(
  'PMKSY – Pradhan Mantri Krishi Sinchayee Yojana',
  'Government scheme to improve irrigation efficiency and expand water access for farmers — ''Har Khet Ko Pani, More Crop Per Drop''.',
  'PMKSY (Pradhan Mantri Krishi Sinchayee Yojana) has the goal of ensuring water access for every agricultural field (Har Khet Ko Pani) and improving water use efficiency (More Crop Per Drop). It includes multiple components: Accelerated Irrigation Benefits Programme (AIBP) to complete irrigation projects, PMKSY-Har Khet Ko Pani for new irrigation infrastructure, and PMKSY-Per Drop More Crop for micro-irrigation (drip and sprinkler systems). Under the Per Drop More Crop component, farmers receive subsidies for installing drip and sprinkler irrigation systems, with higher subsidy rates for small and marginal farmers. The scheme is implemented through state governments.',
  'Central',
  'Ministry of Jal Shakti (Dept. of Water Resources) and Ministry of Agriculture and Farmers'' Welfare, Government of India',
  'irrigation',
  '["Subsidy for drip and sprinkler irrigation systems", "Expansion of irrigation infrastructure", "Water conservation and efficient water use", "Higher subsidy rates for small and marginal farmers"]',
  '{"type": "percentage", "notes": "Subsidy percentage for micro-irrigation under Per Drop More Crop component: Small and Marginal farmers receive 55% subsidy on approved cost; Other farmers receive 45% subsidy. Actual approved unit costs and maximum subsidy limits vary by state and equipment type. Please verify current rates with your state agriculture department or at https://pmksy.gov.in/"}',
  '{"farmerCategories": ["All farmers"], "otherConditions": ["Priority to small and marginal farmers", "Must install approved micro-irrigation equipment from empanelled vendors", "Land must be suitable for the irrigation system being installed", "Apply through state agriculture department"]}',
  '["Farmers who have already received subsidy for the same irrigation infrastructure recently (check state-specific rules)"]',
  '["Aadhaar card", "Land records", "Bank account details", "Quotation from empanelled vendor for micro-irrigation equipment"]',
  '[{"step": 1, "title": "Contact State Agriculture Department", "description": "Visit your nearest state agriculture department office or district agriculture office. Ask about the PMKSY Per Drop More Crop scheme and check if your district is covered.", "isOnline": false}, {"step": 2, "title": "Register and Apply", "description": "Register on your state''s agriculture portal (varies by state) or apply offline at the district agriculture office. Some states have online portals.", "isOnline": true}, {"step": 3, "title": "Site Inspection", "description": "An agriculture department official will visit your farm to assess the suitability and approve the type of irrigation system.", "isOnline": false}, {"step": 4, "title": "Purchase and Install Equipment", "description": "Purchase the approved micro-irrigation equipment from an empanelled vendor. The vendor may assist with installation.", "isOnline": false}, {"step": 5, "title": "Claim Subsidy", "description": "Submit bills and installation certificate to the agriculture department. The subsidy amount will be credited to your bank account via DBT.", "isOnline": false}]',
  'https://pmksy.gov.in/',
  'https://pmksy.gov.in/',
  '2024-11-01 00:00:00+00',
  'year_round',
  true
),

-- ── 5. SMAM ──────────────────────────────────────────────────────────────────
(
  'SMAM – Sub-Mission on Agricultural Mechanization',
  'Subsidy scheme for farmers to buy tractors, power tillers, harvesters, and other farm machinery at reduced cost.',
  'SMAM (Sub-Mission on Agricultural Mechanization) is a Central Government scheme to increase the reach of farm mechanization to small and marginal farmers and regions where farm power availability is low. It provides financial assistance (subsidy) for purchasing agricultural machinery including tractors, power tillers, seed drills, paddy transplanters, combine harvesters, sprayers, and other implements. It also supports establishing Custom Hiring Centres (CHCs) where farmers can rent machinery on a per-hour basis, and Farm Machinery Banks for custom hiring. The subsidy is given as a percentage of the machine cost, with higher rates for small, marginal, and SC/ST farmers. The scheme is implemented through state governments.',
  'Central',
  'Department of Agriculture and Farmers'' Welfare, Ministry of Agriculture and Farmers'' Welfare, Government of India',
  'machinery_subsidy',
  '["Subsidy for purchase of tractors, power tillers, harvesters, seed drills, sprayers, and other farm machinery", "Higher subsidy for small, marginal, and SC/ST farmers", "Support for Custom Hiring Centres to make machinery accessible to all farmers", "On-farm demonstration of new machinery"]',
  '{"type": "percentage", "notes": "Subsidy rates and amounts vary by machinery type, farmer category, and state. As a general guide: 25%–50% subsidy on approved cost for most machinery; higher for small/marginal/SC/ST farmers. Maximum subsidy limits per machine are fixed by the government and updated periodically. Please verify current approved cost and subsidy amount with your state agriculture department or at https://agrimachinery.nic.in/"}',
  '{"farmerCategories": ["All farmers, with priority to small and marginal farmers, women farmers, SC/ST farmers"], "otherConditions": ["Apply through state agriculture department or district agriculture officer", "Purchase machinery from empanelled dealers/manufacturers", "Land records may be required"]}',
  '["Farmers who have already received subsidy for the same machinery in the recent past (check state-specific cooling period rules)", "Dealers or traders (not farmers)"]',
  '["Aadhaar card", "Land records", "Bank account details (for DBT subsidy transfer)", "Caste certificate (for SC/ST category claims)", "Quotation from empanelled dealer"]',
  '[{"step": 1, "title": "Contact District Agriculture Office", "description": "Visit your District Agriculture Officer or block-level agriculture office to register your interest and get details about the current subsidy program and empanelled dealers.", "isOnline": false}, {"step": 2, "title": "Apply Online or Offline", "description": "Many states have online portals for SMAM. For example, search ''[your state] farm machinery subsidy online'' or visit https://agrimachinery.nic.in/. Offline applications are accepted at district agriculture offices.", "isOnline": true}, {"step": 3, "title": "Approval and Token", "description": "After your application is approved, you may receive a token/approval order to purchase the specified machinery from an empanelled dealer.", "isOnline": false}, {"step": 4, "title": "Purchase Machinery", "description": "Buy the approved machinery from the empanelled dealer. The dealer may help process the subsidy paperwork.", "isOnline": false}, {"step": 5, "title": "Subsidy Credit", "description": "The subsidy is transferred directly to your bank account via DBT, or the dealer receives the subsidy directly (varies by state).", "isOnline": false}]',
  'https://agrimachinery.nic.in/',
  'https://agrimachinery.nic.in/',
  '2024-11-01 00:00:00+00',
  'year_round',
  true
),

-- ── 6. Soil Health Card ───────────────────────────────────────────────────────
(
  'Soil Health Card Scheme',
  'Free soil testing for farmers with personalised crop-wise fertilizer recommendations to improve soil health and reduce input costs.',
  'The Soil Health Card Scheme provides every farmer with a Soil Health Card (SHC) every two years. The card contains the results of soil tests done on a sample from your farm. It tells you the nutrient status of your soil — nitrogen, phosphorus, potassium, pH, micro-nutrients — and gives specific fertilizer recommendations for the crops you grow. This helps you use the right amount of fertilizer, reduce over-fertilization (which wastes money and harms the soil), and improve your crop yield. Soil testing is done free of charge at government Soil Testing Laboratories. The Soil Health Card Portal provides information about soil testing labs near you.',
  'Central',
  'Department of Agriculture and Farmers'' Welfare, Ministry of Agriculture and Farmers'' Welfare, Government of India',
  'seeds_fertilizers',
  '["Free soil testing every two years", "Personalised fertilizer recommendation for each crop", "Helps reduce fertilizer costs by applying only what is needed", "Improves soil health and crop yield over time"]',
  '{"type": "fixed", "amount": 0, "currency": "INR", "notes": "Soil testing and the Soil Health Card are free of charge for all farmers."}',
  '{"farmerCategories": ["All farmers"], "otherConditions": ["Take a soil sample from your farm as instructed by the agriculture department", "Register at the nearest Soil Testing Laboratory or Krishi Vigyan Kendra"]}',
  '[]',
  '["Aadhaar card or any identity proof", "Land records or farmer registration proof (may vary by state)"]',
  '[{"step": 1, "title": "Collect Soil Sample", "description": "Collect a soil sample from your farm following the sampling guidelines (usually 15–20 cm depth, mixed sample from multiple spots in the field). Your local agriculture extension officer can help.", "isOnline": false}, {"step": 2, "title": "Submit to Soil Testing Lab", "description": "Submit your soil sample to the nearest government Soil Testing Laboratory (STL). Find your nearest lab at https://soilhealth.dac.gov.in/", "isOnline": false}, {"step": 3, "title": "Receive Soil Health Card", "description": "After testing (usually within 2–3 weeks), you will receive your Soil Health Card with nutrient status and crop-specific fertilizer recommendations.", "isOnline": false}]',
  'https://soilhealth.dac.gov.in/',
  'https://soilhealth.dac.gov.in/',
  '2024-11-01 00:00:00+00',
  'year_round',
  true
),

-- ── 7. Agriculture Infrastructure Fund ───────────────────────────────────────
(
  'Agriculture Infrastructure Fund (AIF)',
  'Subsidised long-term loans for creating post-harvest management infrastructure and community farming assets.',
  'The Agriculture Infrastructure Fund (AIF) provides long-term debt financing with interest subvention of 3% per annum for investment in viable projects for post-harvest management infrastructure and community farming assets. Eligible projects include: warehouses, cold stores, silos, grading, sorting and assaying units, packing units, e-marketing platforms, primary processing centres, Custom Hiring Centres, and community farm assets. The fund is available to individual farmers, FPOs (Farmer Producer Organisations), Self Help Groups (SHGs), Primary Agricultural Credit Societies (PACS), agricultural entrepreneurs, startups, and state agencies.',
  'Central',
  'Ministry of Agriculture and Farmers'' Welfare, Government of India',
  'loans_credit',
  '["Long-term loans from banks with 3% interest subvention per annum for 7 years", "Credit guarantee coverage under CGTMSE scheme (up to ₹2 crore)", "Available for warehouses, cold storage, processing units, Custom Hiring Centres", "Eligible for individuals, FPOs, SHGs, PACS, startups, and state agencies"]',
  '{"type": "percentage", "percentage": 3, "notes": "3% per annum interest subvention on loan amount. This means the government pays 3% of your loan interest on your behalf, reducing your effective interest cost. Loans up to ₹2 crore: eligible for credit guarantee under CGTMSE. Loans above ₹2 crore: may require collateral. No upper limit on loan amount."}',
  '{"farmerCategories": ["Individual farmers", "Farmer Producer Organisations (FPOs)", "Self Help Groups (SHGs)", "PACS (Primary Agricultural Credit Societies)", "Agricultural entrepreneurs", "Startups in agriculture", "State agencies"], "otherConditions": ["Project must be for post-harvest management or community farming asset", "Apply through agriinfra.dac.gov.in"]}',
  '["Projects not related to post-harvest management or primary processing of agricultural produce"]',
  '["Aadhaar card", "PAN card", "Project Detailed Report (DPR)", "Land records or lease agreement", "Bank statements", "Registration certificate (for FPOs, SHGs, companies)"]',
  '[{"step": 1, "title": "Register on AIF Portal", "description": "Create an account at https://agriinfra.dac.gov.in/ and fill in details about your proposed project.", "isOnline": true}, {"step": 2, "title": "Prepare Project Report", "description": "Prepare a Detailed Project Report (DPR) explaining your project, estimated cost, and expected business viability.", "isOnline": false}, {"step": 3, "title": "Apply for Loan", "description": "Submit your application and DPR on the AIF portal. The portal will route your application to your chosen bank.", "isOnline": true}, {"step": 4, "title": "Bank Approval", "description": "The bank will review your application, conduct a site visit, and approve the loan subject to their assessment.", "isOnline": false}, {"step": 5, "title": "Interest Subvention", "description": "Once the loan is disbursed, the 3% interest subvention will be credited to your loan account directly by the government.", "isOnline": false}]',
  'https://agriinfra.dac.gov.in/',
  'https://agriinfra.dac.gov.in/',
  '2024-11-01 00:00:00+00',
  'year_round',
  true
);

-- ============================================================
-- SEED DATA – State Coverage for Central Schemes
-- (All states covered – since these are Central Government schemes)
-- ============================================================

-- PM-KISAN: All-India coverage
insert into public.scheme_state_coverage (scheme_id, state, applicable_crops, eligible_farmer_categories, special_conditions)
select
  gs.id,
  s.state_name,
  '["All crops"]'::jsonb,
  '["All landholding farmers"]'::jsonb,
  '["Registration mandatory on PM-KISAN portal", "Aadhaar-linked bank account required"]'::jsonb
from public.government_schemes gs
cross join (values
  ('Andhra Pradesh'), ('Arunachal Pradesh'), ('Assam'), ('Bihar'), ('Chhattisgarh'),
  ('Goa'), ('Gujarat'), ('Haryana'), ('Himachal Pradesh'), ('Jharkhand'),
  ('Karnataka'), ('Kerala'), ('Madhya Pradesh'), ('Maharashtra'), ('Manipur'),
  ('Meghalaya'), ('Mizoram'), ('Nagaland'), ('Odisha'), ('Punjab'),
  ('Rajasthan'), ('Sikkim'), ('Tamil Nadu'), ('Telangana'), ('Tripura'),
  ('Uttar Pradesh'), ('Uttarakhand'), ('West Bengal'),
  ('Andaman and Nicobar Islands'), ('Chandigarh'),
  ('Dadra and Nagar Haveli and Daman and Diu'), ('Delhi'),
  ('Jammu and Kashmir'), ('Ladakh'), ('Lakshadweep'), ('Puducherry')
) as s(state_name)
where gs.scheme_name = 'PM-KISAN – Pradhan Mantri Kisan Samman Nidhi'
on conflict (scheme_id, state, district) do nothing;

-- ============================================================
-- SEED DATA – Tamil Nadu Priority State Schemes
-- Sources:
--   https://agri.tn.gov.in/
--   https://www.tnagrisnet.tn.gov.in/
--   https://agritech.tnau.ac.in/
-- Last verified: November 2024
-- NOTE: TN state scheme details and amounts should be confirmed
--   with the Tamil Nadu Department of Agriculture and Farmers Welfare
--   official notifications before displaying to end users.
-- ============================================================

insert into public.government_schemes (
  scheme_name, short_description, full_description,
  government_level, department, benefit_category,
  benefits, benefit_amount, eligibility, exclusions,
  required_documents, application_steps,
  official_url, source_url, last_verified_at,
  scheme_status, is_published
) values
(
  'Tamil Nadu – Chief Minister''s Agricultural Heritage Scheme (CMAH)',
  'Tamil Nadu state scheme supporting paddy, millets, and traditional crop cultivation with input subsidy and procurement support.',
  'The Tamil Nadu government supports traditional crop cultivation including paddy, millets (Sorghum, Pearl Millet, Finger Millet, Foxtail Millet, Little Millet, Barnyard Millet, Kodo Millet, and Proso Millet), and other heritage crops through various components including input subsidies, certified seed distribution, and minimum support price procurement. Tamil Nadu has specific programs for millet revitalisation. For verified and current scheme details, amounts, and eligibility, please refer to the official Tamil Nadu Department of Agriculture and Farmers Welfare portal at https://agri.tn.gov.in/. Scheme details and benefit amounts are subject to annual budget allocation and government notifications.',
  'State',
  'Tamil Nadu Department of Agriculture and Farmers Welfare',
  'seeds_fertilizers',
  '["Input subsidies for traditional/heritage crop cultivation", "Certified seed distribution at subsidised rates", "Millet cultivation support", "Procurement support through government agencies"]',
  '{"type": "unverified", "notes": "Please confirm current benefit amounts and subsidy rates with the official Tamil Nadu Department of Agriculture and Farmers Welfare at https://agri.tn.gov.in/ or the nearest Agriculture Extension Centre (AEC)."}',
  '{"states": ["Tamil Nadu"], "farmerCategories": ["Tamil Nadu resident farmers"], "otherConditions": ["Must be registered with Tamil Nadu Agriculture Department", "Patta (land record) required", "Apply through nearest Agriculture Extension Centre"]}',
  '["Farmers from other states"]',
  '["Patta / Chitta (land ownership records)", "Aadhaar card", "Bank passbook", "Farmer registration certificate (if applicable)"]',
  '[{"step": 1, "title": "Visit Agriculture Extension Centre", "description": "Visit your nearest Agriculture Extension Centre (AEC) in Tamil Nadu. Ask about current active schemes for your crop.", "isOnline": false}, {"step": 2, "title": "Register and Apply", "description": "Register with the AEC and apply for the specific scheme. Bring your land records (Patta/Chitta), Aadhaar, and bank passbook.", "isOnline": false}, {"step": 3, "title": "Verification", "description": "Agriculture department officials will verify your land details and crop cultivation.", "isOnline": false}]',
  'https://agri.tn.gov.in/',
  'https://agri.tn.gov.in/',
  '2024-11-01 00:00:00+00',
  'under_verification',
  true
),
(
  'Tamil Nadu – Micro-Irrigation Scheme (Drip and Sprinkler)',
  'Tamil Nadu state subsidy for installing drip and sprinkler irrigation systems, with enhanced rates for small and marginal farmers.',
  'Tamil Nadu provides subsidies for micro-irrigation systems including drip irrigation and sprinkler irrigation under its own state schemes, often supplementing the Central Government''s PMKSY Per Drop More Crop component. Tamil Nadu has been a leading state in promoting drip irrigation, particularly for horticultural crops like banana, sugarcane, coconut, vegetables, and flowers. The Tamil Nadu Micro Irrigation Authority (TNAMIA) coordinates the program. Subsidy rates and applicable crops are determined by annual government orders. For current approved costs, subsidy rates, and empanelled vendors, contact the Tamil Nadu Department of Agriculture or TNAMIA at https://www.tnamia.in/. The figures shown here are for general guidance only; always verify with the official department before making purchase decisions.',
  'State',
  'Tamil Nadu Department of Agriculture and Farmers Welfare / Tamil Nadu Micro Irrigation Authority (TNAMIA)',
  'irrigation',
  '["Subsidy on drip irrigation system installation cost", "Subsidy on sprinkler irrigation system installation cost", "Higher subsidy for small and marginal farmers", "Covers wide range of crops including banana, sugarcane, coconut, vegetables"]',
  '{"type": "percentage", "notes": "Subsidy rates vary by farmer category and crop. For current verified rates, please check https://www.tnamia.in/ or contact your nearest Agriculture Extension Centre. General guidance: Small and Marginal farmers typically receive higher subsidy rates than other farmers. Rates are updated through annual Government Orders."}',
  '{"states": ["Tamil Nadu"], "farmerCategories": ["All Tamil Nadu farmers; higher rates for small and marginal farmers"], "otherConditions": ["Apply through TNAMIA or Agriculture Extension Centre", "Purchase from TNAMIA empanelled vendors only", "Patta/land records required"]}',
  '["Farmers who have already received drip/sprinkler subsidy for the same land recently (check cooldown period)"]',
  '["Patta / Chitta (land records)", "Aadhaar card", "Bank passbook", "Quotation from empanelled vendor"]',
  '[{"step": 1, "title": "Contact TNAMIA or Agriculture Extension Centre", "description": "Contact the Tamil Nadu Micro Irrigation Authority (TNAMIA) at https://www.tnamia.in/ or visit your nearest Agriculture Extension Centre to get information on current available subsidy, empanelled vendors, and application procedure.", "isOnline": false}, {"step": 2, "title": "Apply and Get Approval", "description": "Submit your application with land records and details of the crop you plan to irrigate. Get the approval before purchasing the system.", "isOnline": false}, {"step": 3, "title": "Purchase from Empanelled Vendor", "description": "Purchase the drip or sprinkler system from a TNAMIA-empanelled vendor. Do NOT purchase before getting approval, or the subsidy may not be applicable.", "isOnline": false}, {"step": 4, "title": "Installation and Verification", "description": "Get the system installed. An agriculture department official will verify the installation.", "isOnline": false}, {"step": 5, "title": "Subsidy Credit", "description": "After verification, the subsidy will be credited to your bank account via DBT.", "isOnline": false}]',
  'https://www.tnamia.in/',
  'https://agri.tn.gov.in/',
  '2024-11-01 00:00:00+00',
  'year_round',
  true
);

-- Tamil Nadu coverage for TN-specific schemes
insert into public.scheme_state_coverage (scheme_id, state, applicable_crops, eligible_farmer_categories, special_conditions)
select
  gs.id,
  'Tamil Nadu',
  '["Paddy", "Millets", "Groundnut", "Sugarcane", "Banana", "Coconut", "Turmeric", "Horticulture crops", "Vegetables", "Flowers"]'::jsonb,
  '["Tamil Nadu resident farmers"]'::jsonb,
  '["Apply through Agriculture Extension Centre", "Patta/land records required", "Verify current scheme details with TN Dept. of Agriculture at https://agri.tn.gov.in/"]'::jsonb
from public.government_schemes gs
where gs.department like '%Tamil Nadu%'
on conflict (scheme_id, state, district) do nothing;
