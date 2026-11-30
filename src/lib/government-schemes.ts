// ─── Government Schemes – Supabase Query Service ──────────────────────────────
// New independent file. Uses existing supabase singleton from src/lib/supabase.ts
// Does NOT modify any existing query file.

import { supabase } from './supabase';
import type {
  GovernmentScheme,
  SchemeStateCoverage,
  FarmerSavedScheme,
  SchemeFilter,
  EligibilityInput,
  EligibilityResult,
  SubsidyCalcInput,
  SubsidyCalcResult,
} from '../types/government-schemes';

const PAGE_SIZE = 20;

// ─── Scheme Queries ───────────────────────────────────────────────────────────

export async function fetchSchemes(
  filter: SchemeFilter,
  page = 0
): Promise<{ data: GovernmentScheme[]; count: number; error: string | null }> {
  try {
    let query = supabase
      .from('government_schemes' as never)
      .select('*', { count: 'exact' })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      .order('scheme_name');

    if (filter.selectedCategory !== 'all') {
      query = query.eq('benefit_category', filter.selectedCategory);
    }
    if (filter.governmentLevel !== 'all') {
      query = query.eq('government_level', filter.governmentLevel);
    }
    if (filter.statusFilter !== 'all') {
      query = query.eq('scheme_status', filter.statusFilter);
    }
    if (filter.searchQuery.trim()) {
      query = query.or(
        `scheme_name.ilike.%${filter.searchQuery.trim()}%,short_description.ilike.%${filter.searchQuery.trim()}%`
      );
    }

    const { data, error, count } = await query;
    if (error) throw error;
    return { data: (data as GovernmentScheme[]) ?? [], count: count ?? 0, error: null };
  } catch (err) {
    console.error('[gov-schemes] fetchSchemes error:', err);
    return { data: [], count: 0, error: 'Failed to load schemes. Please check your connection.' };
  }
}

export async function fetchSchemeById(
  id: string
): Promise<{ data: GovernmentScheme | null; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('government_schemes' as never)
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;
    return { data: data as GovernmentScheme, error: null };
  } catch (err) {
    console.error('[gov-schemes] fetchSchemeById error:', err);
    return { data: null, error: 'Failed to load scheme details.' };
  }
}

export async function fetchSchemeCoverage(
  schemeId: string,
  state?: string
): Promise<{ data: SchemeStateCoverage[]; error: string | null }> {
  try {
    let query = supabase
      .from('scheme_state_coverage' as never)
      .select('*')
      .eq('scheme_id', schemeId);
    if (state) {
      query = query.eq('state', state);
    }
    const { data, error } = await query;
    if (error) throw error;
    return { data: (data as SchemeStateCoverage[]) ?? [], error: null };
  } catch (err) {
    console.error('[gov-schemes] fetchSchemeCoverage error:', err);
    return { data: [], error: 'Failed to load state coverage.' };
  }
}

// ─── Count helpers for dashboard summary cards ────────────────────────────────

export async function fetchSchemeCounts(): Promise<{
  central: number;
  state: number;
  subsidy: number;
  insurance: number;
  error: string | null;
}> {
  try {
    const [centralRes, stateRes, subsidyRes, insuranceRes] = await Promise.all([
      supabase.from('government_schemes' as never).select('id', { count: 'exact', head: true }).eq('government_level', 'Central'),
      supabase.from('government_schemes' as never).select('id', { count: 'exact', head: true }).eq('government_level', 'State'),
      supabase.from('government_schemes' as never).select('id', { count: 'exact', head: true }).in('benefit_category', ['machinery_subsidy', 'irrigation', 'seeds_fertilizers', 'horticulture']),
      supabase.from('government_schemes' as never).select('id', { count: 'exact', head: true }).eq('benefit_category', 'crop_insurance'),
    ]);
    return {
      central:   centralRes.count   ?? 0,
      state:     stateRes.count     ?? 0,
      subsidy:   subsidyRes.count   ?? 0,
      insurance: insuranceRes.count ?? 0,
      error: null,
    };
  } catch (err) {
    console.error('[gov-schemes] fetchSchemeCounts error:', err);
    return { central: 0, state: 0, subsidy: 0, insurance: 0, error: 'Failed to load counts.' };
  }
}

// ─── Eligibility matching ─────────────────────────────────────────────────────

export async function matchEligibility(
  input: EligibilityInput
): Promise<{ results: EligibilityResult[]; error: string | null }> {
  if (!input.state) {
    return { results: [], error: 'Please select a state to find schemes.' };
  }

  try {
    // Fetch coverage rows for the selected state
    const { data: coverageRows, error: covError } = await supabase
      .from('scheme_state_coverage' as never)
      .select('*')
      .eq('state', input.state);

    if (covError) throw covError;
    const coverage = (coverageRows as SchemeStateCoverage[]) ?? [];

    if (coverage.length === 0) {
      return { results: [], error: null };
    }

    // Fetch the actual scheme records
    const schemeIds = [...new Set(coverage.map((c) => c.scheme_id))];
    const { data: schemesData, error: schError } = await supabase
      .from('government_schemes' as never)
      .select('*')
      .in('id', schemeIds);

    if (schError) throw schError;
    const schemes = (schemesData as GovernmentScheme[]) ?? [];

    const results: EligibilityResult[] = schemes.map((scheme) => {
      const cov = coverage.find((c) => c.scheme_id === scheme.id) ?? null;
      const reasons: string[] = [];
      let matchStatus: EligibilityResult['matchStatus'] = 'eligible';

      // Check category match
      if (input.assistanceType && (input.assistanceType as string) !== '') {
        const categoryMap: Record<string, string[]> = {
          financial:         ['income_support', 'small_marginal_farmer'],
          equipment_subsidy: ['machinery_subsidy'],
          irrigation:        ['irrigation'],
          crop_insurance:    ['crop_insurance'],
          seeds_fertilizers: ['seeds_fertilizers'],
          horticulture:      ['horticulture'],
          livestock_dairy:   ['livestock'],
          agri_infrastructure: ['loans_credit'],
          agri_loans:        ['loans_credit'],
        };
        const matchedCategories = categoryMap[input.assistanceType] ?? [];
        if (matchedCategories.length > 0 && !matchedCategories.includes(scheme.benefit_category)) {
          matchStatus = 'not_matching';
          reasons.push(`This scheme is for ${scheme.benefit_category.replace(/_/g, ' ')}, not ${input.assistanceType.replace(/_/g, ' ')}.`);
        }
      }

      // Check crop match if applicable
      if (input.crop && cov?.applicable_crops && Array.isArray(cov.applicable_crops)) {
        const crops = cov.applicable_crops as string[];
        if (crops.length > 0 && !crops.some((c) => c.toLowerCase() === 'all crops' || c.toLowerCase().includes(input.crop.toLowerCase()))) {
          if (matchStatus !== 'not_matching') matchStatus = 'more_info_needed';
          reasons.push(`This scheme covers: ${crops.slice(0, 3).join(', ')}. Your crop (${input.crop}) may or may not qualify — please verify with the department.`);
        }
      }

      // Land holding check
      if (input.landHolding && scheme.eligibility) {
        const eligibility = scheme.eligibility as { landHolding?: string[] };
        if (eligibility.landHolding && !eligibility.landHolding.includes(input.landHolding) && !eligibility.landHolding.includes('all')) {
          if (matchStatus !== 'not_matching') matchStatus = 'more_info_needed';
          reasons.push('Your land holding category may affect eligibility. Please verify with the official department.');
        }
      }

      if (reasons.length === 0) {
        reasons.push('Based on your selections, you may potentially be eligible for this scheme.');
        reasons.push('Please verify eligibility and apply through the official government department.');
      }

      return { scheme, coverage: cov, matchStatus, reasons };
    });

    // Sort: eligible first, then more_info_needed, then not_matching
    const order = { eligible: 0, more_info_needed: 1, not_matching: 2 };
    results.sort((a, b) => order[a.matchStatus] - order[b.matchStatus]);

    return { results, error: null };
  } catch (err) {
    console.error('[gov-schemes] matchEligibility error:', err);
    return { results: [], error: 'Failed to check eligibility. Please try again.' };
  }
}

// ─── Subsidy Calculator ───────────────────────────────────────────────────────

export async function calculateSubsidy(
  input: SubsidyCalcInput
): Promise<SubsidyCalcResult> {
  if (!input.schemeId || input.projectCost <= 0) {
    return {
      estimatedSubsidy: null,
      farmerContribution: null,
      maxEligibleAssistance: null,
      subsidyRate: null,
      explanation: 'Please enter a valid project cost and select a scheme.',
      isVerified: false,
    };
  }

  try {
    const { data: coverageRows } = await supabase
      .from('scheme_state_coverage' as never)
      .select('*')
      .eq('scheme_id', input.schemeId)
      .eq('state', input.state)
      .limit(1);

    const coverage = ((coverageRows as SchemeStateCoverage[]) ?? [])[0];

    if (!coverage || coverage.subsidy_rate === null) {
      return {
        estimatedSubsidy: null,
        farmerContribution: null,
        maxEligibleAssistance: null,
        subsidyRate: null,
        explanation:
          'The subsidy rate for this scheme in your state has not been verified. ' +
          'Please confirm the current assistance amount with the official department before making any financial decisions.',
        isVerified: false,
      };
    }

    const rate = coverage.subsidy_rate / 100;
    const maxAssistance = coverage.maximum_assistance;

    let estimatedSubsidy = input.projectCost * rate;
    if (maxAssistance !== null && estimatedSubsidy > maxAssistance) {
      estimatedSubsidy = maxAssistance;
    }

    const farmerContribution = input.projectCost - estimatedSubsidy;

    return {
      estimatedSubsidy,
      farmerContribution,
      maxEligibleAssistance: maxAssistance,
      subsidyRate: coverage.subsidy_rate,
      explanation:
        `Based on the recorded subsidy rate of ${coverage.subsidy_rate}% for ${input.state}, ` +
        `on a project cost of ₹${input.projectCost.toLocaleString('en-IN')}, ` +
        `the estimated government subsidy is ₹${estimatedSubsidy.toLocaleString('en-IN')}. ` +
        `Your estimated contribution is ₹${farmerContribution.toLocaleString('en-IN')}. ` +
        (maxAssistance ? `The maximum eligible assistance is ₹${maxAssistance.toLocaleString('en-IN')}. ` : '') +
        'This is an estimate only. Actual amounts depend on government approval and official notifications.',
      isVerified: true,
    };
  } catch (err) {
    console.error('[gov-schemes] calculateSubsidy error:', err);
    return {
      estimatedSubsidy: null,
      farmerContribution: null,
      maxEligibleAssistance: null,
      subsidyRate: null,
      explanation: 'Failed to calculate subsidy. Please try again.',
      isVerified: false,
    };
  }
}

// ─── Saved Schemes ────────────────────────────────────────────────────────────

export async function fetchSavedSchemes(
  userId: string
): Promise<{ data: FarmerSavedScheme[]; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('farmer_saved_schemes' as never)
      .select('*, scheme:government_schemes(*)')
      .eq('user_id', userId)
      .order('saved_at', { ascending: false });

    if (error) throw error;
    return { data: (data as FarmerSavedScheme[]) ?? [], error: null };
  } catch (err) {
    console.error('[gov-schemes] fetchSavedSchemes error:', err);
    return { data: [], error: 'Failed to load saved schemes.' };
  }
}

export async function saveScheme(
  userId: string,
  schemeId: string
): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase
      .from('farmer_saved_schemes' as never)
      .insert({ user_id: userId, scheme_id: schemeId });
    if (error) {
      if (error.code === '23505') return { error: null }; // already saved
      throw error;
    }
    return { error: null };
  } catch (err) {
    console.error('[gov-schemes] saveScheme error:', err);
    return { error: 'Failed to save scheme.' };
  }
}

export async function unsaveScheme(
  userId: string,
  schemeId: string
): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase
      .from('farmer_saved_schemes' as never)
      .delete()
      .eq('user_id', userId)
      .eq('scheme_id', schemeId);
    if (error) throw error;
    return { error: null };
  } catch (err) {
    console.error('[gov-schemes] unsaveScheme error:', err);
    return { error: 'Failed to remove saved scheme.' };
  }
}

export async function fetchSavedSchemeIds(
  userId: string
): Promise<Set<string>> {
  try {
    const { data } = await supabase
      .from('farmer_saved_schemes' as never)
      .select('scheme_id')
      .eq('user_id', userId);
    return new Set(((data as { scheme_id: string }[]) ?? []).map((r) => r.scheme_id));
  } catch {
    return new Set();
  }
}
