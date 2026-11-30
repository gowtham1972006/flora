// ─── useGovernmentSchemes Hook ────────────────────────────────────────────────
// New independent hook. Does NOT modify any existing hook.

import { useState, useEffect, useCallback } from 'react';
import type {
  GovernmentScheme,
  SchemeFilter,
  EligibilityInput,
  EligibilityResult,
  SubsidyCalcInput,
  SubsidyCalcResult,
  FarmerSavedScheme,
} from '../types/government-schemes';
import {
  fetchSchemes,
  fetchSchemeById,
  fetchSchemeCounts,
  matchEligibility,
  calculateSubsidy,
  fetchSavedSchemes,
  fetchSavedSchemeIds,
  saveScheme,
  unsaveScheme,
} from '../lib/government-schemes';

const DEFAULT_FILTER: SchemeFilter = {
  searchQuery: '',
  selectedState: '',
  selectedDistrict: '',
  selectedCategory: 'all',
  governmentLevel: 'all',
  statusFilter: 'all',
};

// ─── Main schemes listing hook ────────────────────────────────────────────────

export function useGovernmentSchemes(userId?: string | null) {
  const [schemes, setSchemes] = useState<GovernmentScheme[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<SchemeFilter>(DEFAULT_FILTER);

  const [counts, setCounts] = useState({ central: 0, state: 0, subsidy: 0, insurance: 0 });
  const [countsLoading, setCountsLoading] = useState(true);

  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  // Load dashboard summary counts on mount
  useEffect(() => {
    setCountsLoading(true);
    fetchSchemeCounts()
      .then((res) => {
        if (!res.error) setCounts(res);
      })
      .finally(() => setCountsLoading(false));
  }, []);

  // Load saved scheme IDs if authenticated
  useEffect(() => {
    if (!userId) { setSavedIds(new Set()); return; }
    fetchSavedSchemeIds(userId).then(setSavedIds);
  }, [userId]);

  // Fetch schemes when filter or page changes
  const loadSchemes = useCallback(async (f: SchemeFilter, p: number) => {
    setLoading(true);
    setError(null);
    const { data, count, error: err } = await fetchSchemes(f, p);
    setSchemes(data);
    setTotalCount(count);
    if (err) setError(err);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadSchemes(filter, page);
  }, [filter, page, loadSchemes]);

  const updateFilter = useCallback((partial: Partial<SchemeFilter>) => {
    setFilter((prev) => ({ ...prev, ...partial }));
    setPage(0);
  }, []);

  const resetFilter = useCallback(() => {
    setFilter(DEFAULT_FILTER);
    setPage(0);
  }, []);

  const handleSaveScheme = useCallback(async (schemeId: string) => {
    if (!userId) return;
    setSavedIds((prev) => new Set(prev).add(schemeId));
    const { error: err } = await saveScheme(userId, schemeId);
    if (err) setSavedIds((prev) => { const s = new Set(prev); s.delete(schemeId); return s; });
  }, [userId]);

  const handleUnsaveScheme = useCallback(async (schemeId: string) => {
    if (!userId) return;
    setSavedIds((prev) => { const s = new Set(prev); s.delete(schemeId); return s; });
    const { error: err } = await unsaveScheme(userId, schemeId);
    if (err) setSavedIds((prev) => new Set(prev).add(schemeId));
  }, [userId]);

  return {
    schemes,
    totalCount,
    page,
    setPage,
    loading,
    error,
    filter,
    updateFilter,
    resetFilter,
    counts,
    countsLoading,
    savedIds,
    handleSaveScheme,
    handleUnsaveScheme,
    reload: () => loadSchemes(filter, page),
  };
}

// ─── Single scheme detail hook ────────────────────────────────────────────────

export function useSchemeDetail(schemeId: string | null) {
  const [scheme, setScheme] = useState<GovernmentScheme | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schemeId) { setScheme(null); return; }
    setLoading(true);
    setError(null);
    fetchSchemeById(schemeId)
      .then(({ data, error: err }) => {
        setScheme(data);
        if (err) setError(err);
      })
      .finally(() => setLoading(false));
  }, [schemeId]);

  return { scheme, loading, error };
}

// ─── Eligibility checker hook ─────────────────────────────────────────────────

export function useEligibilityChecker() {
  const [input, setInput] = useState<EligibilityInput>({
    state: '',
    district: '',
    crop: '',
    landHolding: '',
    farmingActivity: '',
    irrigationMethod: '',
    assistanceType: '',
    farmerCategory: '',
  });
  const [results, setResults] = useState<EligibilityResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const updateInput = useCallback((partial: Partial<EligibilityInput>) => {
    setInput((prev) => ({ ...prev, ...partial }));
  }, []);

  const checkEligibility = useCallback(async () => {
    setLoading(true);
    setError(null);
    setHasSearched(true);
    const { results: res, error: err } = await matchEligibility(input);
    setResults(res);
    if (err) setError(err);
    setLoading(false);
  }, [input]);

  const reset = useCallback(() => {
    setInput({ state: '', district: '', crop: '', landHolding: '', farmingActivity: '', irrigationMethod: '', assistanceType: '', farmerCategory: '' });
    setResults([]);
    setError(null);
    setHasSearched(false);
  }, []);

  return { input, updateInput, results, loading, error, hasSearched, checkEligibility, reset };
}

// ─── Subsidy calculator hook ──────────────────────────────────────────────────

export function useSubsidyCalculator() {
  const [input, setInput] = useState<SubsidyCalcInput>({
    schemeId: '',
    state: '',
    farmerCategory: '',
    projectCost: 0,
  });
  const [result, setResult] = useState<SubsidyCalcResult | null>(null);
  const [loading, setLoading] = useState(false);

  const updateInput = useCallback((partial: Partial<SubsidyCalcInput>) => {
    setInput((prev) => ({ ...prev, ...partial }));
    setResult(null);
  }, []);

  const calculate = useCallback(async () => {
    setLoading(true);
    const res = await calculateSubsidy(input);
    setResult(res);
    setLoading(false);
  }, [input]);

  const reset = useCallback(() => {
    setInput({ schemeId: '', state: '', farmerCategory: '', projectCost: 0 });
    setResult(null);
  }, []);

  return { input, updateInput, result, loading, calculate, reset };
}

// ─── Saved schemes hook ───────────────────────────────────────────────────────

export function useSavedSchemes(userId: string | null) {
  const [saved, setSaved] = useState<FarmerSavedScheme[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) { setSaved([]); return; }
    setLoading(true);
    const { data, error: err } = await fetchSavedSchemes(userId);
    setSaved(data);
    if (err) setError(err);
    setLoading(false);
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const remove = useCallback(async (schemeId: string) => {
    if (!userId) return;
    setSaved((prev) => prev.filter((s) => s.scheme_id !== schemeId));
    await unsaveScheme(userId, schemeId);
  }, [userId]);

  return { saved, loading, error, reload: load, remove };
}
