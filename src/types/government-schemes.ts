// ─── Government Schemes & Benefits – TypeScript Types ────────────────────────
// New file. Does NOT modify src/types.ts except adding 'farmer_benefits' to ScreenType.

// ─── Enumerations ─────────────────────────────────────────────────────────────

export type GovernmentLevel = 'Central' | 'State' | 'District';

export type SchemeStatus =
  | 'open'
  | 'upcoming'
  | 'closed'
  | 'seasonal'
  | 'year_round'
  | 'under_verification'
  | 'discontinued';

export type BenefitCategory =
  | 'income_support'
  | 'machinery_subsidy'
  | 'irrigation'
  | 'crop_insurance'
  | 'seeds_fertilizers'
  | 'horticulture'
  | 'loans_credit'
  | 'livestock'
  | 'small_marginal_farmer';

export type LandHoldingCategory =
  | 'marginal'
  | 'small'
  | 'other'
  | 'tenant_lease'
  | 'not_sure';

export type AssistanceType =
  | 'financial'
  | 'equipment_subsidy'
  | 'irrigation'
  | 'crop_insurance'
  | 'seeds_fertilizers'
  | 'horticulture'
  | 'livestock_dairy'
  | 'agri_infrastructure'
  | 'agri_loans';

// ─── State & District Data ────────────────────────────────────────────────────

export interface IndianState {
  code: string;
  name: string;
  type: 'state' | 'ut';
  officialPortal?: string;
  agricultureDept?: string;
}

export interface District {
  code: string;
  name: string;
  stateCode: string;
}

// ─── Scheme Data Structures ───────────────────────────────────────────────────

export interface BenefitAmount {
  type: 'fixed' | 'percentage' | 'per_unit' | 'variable' | 'unverified';
  amount?: number;
  percentage?: number;
  unit?: string;
  maxAmount?: number;
  currency?: string;
  notes?: string;
}

export interface EligibilityCriteria {
  landHolding?: LandHoldingCategory[];
  farmerCategories?: string[];
  crops?: string[];
  states?: string[];
  minimumLandArea?: string;
  maximumLandArea?: string;
  aadhaarRequired?: boolean;
  bankAccountRequired?: boolean;
  otherConditions?: string[];
}

export interface ApplicationStep {
  step: number;
  title: string;
  description: string;
  isOnline: boolean;
}

// ─── Main Scheme Types ────────────────────────────────────────────────────────

export interface GovernmentScheme {
  id: string;
  scheme_name: string;
  short_description: string;
  full_description: string;
  government_level: GovernmentLevel;
  department: string;
  benefit_category: BenefitCategory;
  benefits: string[];
  benefit_amount: BenefitAmount;
  eligibility: EligibilityCriteria;
  exclusions: string[];
  required_documents: string[];
  application_steps: ApplicationStep[];
  official_url: string | null;
  source_url: string | null;
  source_updated_at: string | null;
  last_verified_at: string | null;
  application_start: string | null;
  application_end: string | null;
  scheme_status: SchemeStatus;
  created_at: string;
  updated_at: string;
}

export interface SchemeStateCoverage {
  id: string;
  scheme_id: string;
  state: string;
  district: string | null;
  applicable_crops: string[] | null;
  eligible_farmer_categories: string[] | null;
  subsidy_rate: number | null;
  maximum_assistance: number | null;
  minimum_contribution: number | null;
  application_window: { start?: string; end?: string; notes?: string } | null;
  special_conditions: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface FarmerSavedScheme {
  id: string;
  user_id: string;
  scheme_id: string;
  saved_at: string;
  scheme?: GovernmentScheme; // joined
}

// ─── UI-specific types ────────────────────────────────────────────────────────

export interface SchemeFilter {
  searchQuery: string;
  selectedState: string;
  selectedDistrict: string;
  selectedCategory: BenefitCategory | 'all';
  governmentLevel: GovernmentLevel | 'all';
  statusFilter: SchemeStatus | 'all';
}

export interface EligibilityInput {
  state: string;
  district: string;
  crop: string;
  landHolding: LandHoldingCategory | '';
  farmingActivity: string;
  irrigationMethod: string;
  assistanceType: AssistanceType | '';
  farmerCategory: string;
}

export interface EligibilityResult {
  scheme: GovernmentScheme;
  coverage: SchemeStateCoverage | null;
  matchStatus: 'eligible' | 'more_info_needed' | 'not_matching';
  reasons: string[];
}

export interface SubsidyCalcInput {
  schemeId: string;
  state: string;
  farmerCategory: LandHoldingCategory | '';
  projectCost: number;
}

export interface SubsidyCalcResult {
  estimatedSubsidy: number | null;
  farmerContribution: number | null;
  maxEligibleAssistance: number | null;
  subsidyRate: number | null;
  explanation: string;
  isVerified: boolean;
}

// ─── Category metadata for UI ─────────────────────────────────────────────────

export interface CategoryMeta {
  id: BenefitCategory | 'all';
  label: string;
  icon: string;
  description: string;
}

export const BENEFIT_CATEGORIES: CategoryMeta[] = [
  { id: 'all',                 label: 'All Schemes',               icon: '🌾', description: 'All government agricultural schemes' },
  { id: 'income_support',      label: 'Income Support',            icon: '💰', description: 'Direct financial assistance and DBT' },
  { id: 'machinery_subsidy',   label: 'Machinery Subsidies',       icon: '🚜', description: 'Tractors, harvesters, and farm equipment' },
  { id: 'irrigation',          label: 'Irrigation & Water',        icon: '💧', description: 'Drip, sprinkler, and water conservation' },
  { id: 'crop_insurance',      label: 'Crop Insurance',            icon: '🛡️', description: 'Crop protection and loss compensation' },
  { id: 'seeds_fertilizers',   label: 'Seeds & Fertilizers',       icon: '🌱', description: 'Subsidized seeds and fertilizer programs' },
  { id: 'horticulture',        label: 'Horticulture',              icon: '🍎', description: 'Fruits, vegetables, and plantation crops' },
  { id: 'loans_credit',        label: 'Loans & Credit',            icon: '🏦', description: 'Kisan Credit Card and agricultural loans' },
  { id: 'livestock',           label: 'Livestock & Dairy',         icon: '🐄', description: 'Dairy, poultry, fisheries, and beekeeping' },
  { id: 'small_marginal_farmer', label: 'Small & Marginal Farmers', icon: '👨‍🌾', description: 'Special programs for small and marginal farmers' },
];

// ─── Indian States & UTs ──────────────────────────────────────────────────────

export const INDIAN_STATES: IndianState[] = [
  // States
  { code: 'AP', name: 'Andhra Pradesh',    type: 'state', officialPortal: 'https://apagrisnet.gov.in/', agricultureDept: 'Department of Agriculture' },
  { code: 'AR', name: 'Arunachal Pradesh', type: 'state' },
  { code: 'AS', name: 'Assam',             type: 'state', officialPortal: 'https://agri.assam.gov.in/' },
  { code: 'BR', name: 'Bihar',             type: 'state', officialPortal: 'https://dbtagriculture.bihar.gov.in/' },
  { code: 'CG', name: 'Chhattisgarh',      type: 'state' },
  { code: 'GA', name: 'Goa',               type: 'state' },
  { code: 'GJ', name: 'Gujarat',           type: 'state', officialPortal: 'https://agri.gujarat.gov.in/' },
  { code: 'HR', name: 'Haryana',           type: 'state', officialPortal: 'https://agriharyana.gov.in/' },
  { code: 'HP', name: 'Himachal Pradesh',  type: 'state' },
  { code: 'JH', name: 'Jharkhand',         type: 'state' },
  { code: 'KA', name: 'Karnataka',         type: 'state', officialPortal: 'https://raitamitra.karnataka.gov.in/' },
  { code: 'KL', name: 'Kerala',            type: 'state', officialPortal: 'https://www.keralaagriculture.gov.in/' },
  { code: 'MP', name: 'Madhya Pradesh',    type: 'state', officialPortal: 'https://mpfsts.mp.gov.in/' },
  { code: 'MH', name: 'Maharashtra',       type: 'state', officialPortal: 'https://dbt.mahapocra.gov.in/' },
  { code: 'MN', name: 'Manipur',           type: 'state' },
  { code: 'ML', name: 'Meghalaya',         type: 'state' },
  { code: 'MZ', name: 'Mizoram',           type: 'state' },
  { code: 'NL', name: 'Nagaland',          type: 'state' },
  { code: 'OD', name: 'Odisha',            type: 'state', officialPortal: 'https://agriodisha.nic.in/' },
  { code: 'PB', name: 'Punjab',            type: 'state', officialPortal: 'https://www.agripb.gov.in/' },
  { code: 'RJ', name: 'Rajasthan',         type: 'state', officialPortal: 'https://rajkisan.sabha.rajasthan.gov.in/' },
  { code: 'SK', name: 'Sikkim',            type: 'state' },
  { code: 'TN', name: 'Tamil Nadu',        type: 'state', officialPortal: 'https://agri.tn.gov.in/', agricultureDept: 'Department of Agriculture and Farmers Welfare' },
  { code: 'TS', name: 'Telangana',         type: 'state', officialPortal: 'https://farmer.telangana.gov.in/' },
  { code: 'TR', name: 'Tripura',           type: 'state' },
  { code: 'UP', name: 'Uttar Pradesh',     type: 'state', officialPortal: 'https://upagriculture.com/' },
  { code: 'UK', name: 'Uttarakhand',       type: 'state' },
  { code: 'WB', name: 'West Bengal',       type: 'state', officialPortal: 'https://matirkatha.net/' },
  // Union Territories
  { code: 'AN', name: 'Andaman and Nicobar Islands',                    type: 'ut' },
  { code: 'CH', name: 'Chandigarh',                                     type: 'ut' },
  { code: 'DN', name: 'Dadra and Nagar Haveli and Daman and Diu',       type: 'ut' },
  { code: 'DL', name: 'Delhi',                                          type: 'ut' },
  { code: 'JK', name: 'Jammu and Kashmir',                              type: 'ut' },
  { code: 'LA', name: 'Ladakh',                                         type: 'ut' },
  { code: 'LD', name: 'Lakshadweep',                                    type: 'ut' },
  { code: 'PY', name: 'Puducherry',                                     type: 'ut' },
];

// ─── Scheme Status labels ─────────────────────────────────────────────────────

export const SCHEME_STATUS_LABELS: Record<SchemeStatus, { label: string; color: string }> = {
  open:               { label: 'Open',              color: 'bg-green-100 text-green-800' },
  upcoming:           { label: 'Upcoming',           color: 'bg-blue-100 text-blue-800' },
  closed:             { label: 'Closed',             color: 'bg-red-100 text-red-800' },
  seasonal:           { label: 'Seasonal',           color: 'bg-amber-100 text-amber-800' },
  year_round:         { label: 'Year Round',         color: 'bg-emerald-100 text-emerald-800' },
  under_verification: { label: 'Under Verification', color: 'bg-gray-100 text-gray-700' },
  discontinued:       { label: 'Discontinued',       color: 'bg-red-100 text-red-700' },
};

// ─── Glossary of technical terms ──────────────────────────────────────────────

export const SCHEME_GLOSSARY: Record<string, string> = {
  DBT: 'Direct Benefit Transfer – the government sends money directly into your registered bank account, without any middleman.',
  MSP: 'Minimum Support Price – the minimum price the government guarantees to buy your crop for, so you are protected from market price drops.',
  KCC: 'Kisan Credit Card – a special bank card for farmers that gives you flexible short-term credit for seeds, fertilizers, and farm expenses at a low interest rate.',
  eKYC: 'Electronic Know Your Customer – a digital process to verify your identity using Aadhaar, so you do not need to submit paper documents every time.',
  Beneficiary: 'A farmer or person who receives benefits or financial assistance from a government scheme.',
  'Interest Subvention': 'The government pays part of your loan interest on your behalf, so you pay a lower interest rate than the bank normally charges.',
  Landholding: 'The total area of farmland you own or lease. Government schemes often have different benefits based on your landholding size.',
  'Marginal Farmer': 'A farmer who owns or cultivates less than 1 hectare (about 2.5 acres) of land.',
  'Small Farmer': 'A farmer who owns or cultivates between 1 and 2 hectares (about 2.5 to 5 acres) of land.',
  FPO: 'Farmer Producer Organisation – a group of farmers who come together to get better prices for their produce, share equipment, and access government schemes together.',
  RKVY: 'Rashtriya Krishi Vikas Yojana – a central government scheme that gives funds to states to improve agriculture and allied sectors.',
  PMFBY: 'Pradhan Mantri Fasal Bima Yojana – the central government crop insurance scheme that protects farmers against crop losses due to natural calamities.',
};
