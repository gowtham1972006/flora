// ─── BenefitsDashboard.tsx ────────────────────────────────────────────────────
// Main page container for the Farmer Benefits Hub.
// Rendered by App.tsx when currentScreen === 'farmer_benefits'.
// Self-contained – does not modify any existing component.

import React, { useState, useCallback } from 'react';
import { Landmark, Info, ExternalLink } from 'lucide-react';

// New styles – scoped to .gb-* prefix
import '../../styles/government-benefits.css';

// New hooks and components (all in government-benefits/)
import { SchemeFilters } from './SchemeFilters';
import { SchemeCategories } from './SchemeCategories';
import { SchemeCard } from './SchemeCard';
import { SchemeDetails } from './SchemeDetails';
import { EligibilityChecker } from './EligibilityChecker';
import { SubsidyCalculator } from './SubsidyCalculator';
import { SavedSchemes } from './SavedSchemes';

// Hooks
import {
  useGovernmentSchemes,
  useSchemeDetail,
  useEligibilityChecker,
  useSubsidyCalculator,
  useSavedSchemes,
} from '../../hooks/useGovernmentSchemes';

import type { GovernmentScheme, BenefitCategory } from '../../types/government-schemes';
import { INDIAN_STATES } from '../../types/government-schemes';

type TabId = 'browse' | 'eligibility' | 'calculator' | 'saved';

interface BenefitsDashboardProps {
  userId: string | null | undefined;
  onLoginPrompt: () => void;
}

const PAGE_SIZE = 20;

export const BenefitsDashboard: React.FC<BenefitsDashboardProps> = ({
  userId,
  onLoginPrompt,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('browse');
  const [selectedSchemeId, setSelectedSchemeId] = useState<string | null>(null);

  // ── Schemes listing ────────────────────────────────────────────────────────
  const {
    schemes,
    totalCount,
    page,
    setPage,
    loading: schemesLoading,
    error: schemesError,
    filter,
    updateFilter,
    resetFilter,
    counts,
    countsLoading,
    savedIds,
    handleSaveScheme,
    handleUnsaveScheme,
  } = useGovernmentSchemes(userId);

  // ── Scheme detail ──────────────────────────────────────────────────────────
  const { scheme: detailScheme, loading: detailLoading } = useSchemeDetail(selectedSchemeId);

  // ── Eligibility checker ────────────────────────────────────────────────────
  const eligibility = useEligibilityChecker();

  // ── Subsidy calculator ─────────────────────────────────────────────────────
  const calculator = useSubsidyCalculator();

  // ── Saved schemes ──────────────────────────────────────────────────────────
  const { saved, loading: savedLoading, error: savedError, reload: reloadSaved, remove: removeSaved } = useSavedSchemes(userId ?? null);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleSelectScheme = useCallback((scheme: GovernmentScheme) => {
    setSelectedSchemeId(scheme.id);
  }, []);

  const handleSelectSchemeById = useCallback((id: string) => {
    setSelectedSchemeId(id);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedSchemeId(null);
  }, []);

  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab);
    setSelectedSchemeId(null);
    if (tab === 'saved') reloadSaved();
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const selectedState = INDIAN_STATES.find((s) => s.name === filter.selectedState);

  return (
    <div className="gb-page">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="gb-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.4rem' }}>
          <div style={{ width: '2rem', height: '2rem', background: '#4c6635', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Landmark className="w-4 h-4" style={{ color: '#ffffff' }} />
          </div>
          <h1 className="gb-title" style={{ margin: 0 }}>Farmer Benefits Hub</h1>
        </div>
        <p className="gb-subtitle">
          Discover government subsidies, financial assistance and agricultural welfare schemes
          available to farmers across India.
        </p>
      </div>

      {/* ── Disclaimer ─────────────────────────────────────────────────────── */}
      <div className="gb-disclaimer">
        <Info style={{ display: 'inline', width: '0.875rem', height: '0.875rem', verticalAlign: 'text-bottom', marginRight: '0.3rem' }} />
        FLORA is an independent agricultural information platform. It is not a government portal.
        Scheme information is provided for guidance, and applications and approvals are handled by the
        respective government departments.
      </div>

      {/* ── Summary count cards ─────────────────────────────────────────────── */}
      <div className="gb-summary-grid">
        {[
          { icon: '🏛️', label: 'Central Schemes',          count: counts.central,   loading: countsLoading },
          { icon: '🗺️', label: 'State-Specific Schemes',   count: counts.state,     loading: countsLoading },
          { icon: '💰', label: 'Subsidy & Equipment',       count: counts.subsidy,   loading: countsLoading },
          { icon: '🛡️', label: 'Crop Insurance',            count: counts.insurance, loading: countsLoading },
        ].map((card) => (
          <div key={card.label} className="gb-summary-card">
            <div className="gb-summary-card-icon">{card.icon}</div>
            <div className="gb-summary-card-count">
              {card.loading ? '…' : card.count}
            </div>
            <div className="gb-summary-card-label">{card.label}</div>
          </div>
        ))}
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────────────── */}
      <div className="gb-tabs" role="tablist">
        {([
          { id: 'browse',      label: '🌾 Browse Schemes' },
          { id: 'eligibility', label: '🔍 Check Eligibility' },
          { id: 'calculator',  label: '🧮 Subsidy Calculator' },
          { id: 'saved',       label: '🔖 Saved' },
        ] as { id: TabId; label: string }[]).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`gb-tab${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => handleTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ══ Tab: Browse Schemes ════════════════════════════════════════════════ */}
      {activeTab === 'browse' && (
        <>
          {/* Filters */}
          <SchemeFilters
            filter={filter}
            onFilterChange={updateFilter}
            onReset={resetFilter}
          />

          {/* Category pills */}
          <SchemeCategories
            selected={filter.selectedCategory}
            onSelect={(cat) => updateFilter({ selectedCategory: cat as BenefitCategory | 'all' })}
          />

          {/* State not-available notice */}
          {filter.selectedState && !schemesLoading && schemes.length === 0 && !schemesError && (
            <div className="gb-not-available" style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>🗺️</div>
              <div style={{ fontWeight: 600, marginBottom: '0.4rem' }}>
                No verified scheme information is currently available for {filter.selectedState}
              </div>
              <div>
                Please check the official state agriculture department portal for current schemes.
              </div>
              {selectedState?.officialPortal && (
                <div style={{ marginTop: '0.75rem' }}>
                  <a
                    href={selectedState.officialPortal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gb-link-btn"
                    style={{ display: 'inline-flex', fontSize: '0.8rem' }}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {filter.selectedState} Agriculture Portal
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Error state */}
          {schemesError && (
            <div className="gb-empty-state">
              <div className="gb-empty-state-icon">⚠️</div>
              <div className="gb-empty-state-title">Could not load schemes</div>
              <p className="gb-empty-state-body">{schemesError}</p>
            </div>
          )}

          {/* Loading skeletons */}
          {schemesLoading && (
            <div className="gb-scheme-list">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="gb-skeleton gb-skeleton-card" />
              ))}
            </div>
          )}

          {/* Schemes list */}
          {!schemesLoading && !schemesError && schemes.length > 0 && (
            <>
              <div style={{ fontSize: '0.775rem', color: '#50634e', marginBottom: '0.75rem' }}>
                Showing {schemes.length} of {totalCount} schemes
                {filter.selectedState && ` for ${filter.selectedState}`}
              </div>
              <div className="gb-scheme-list">
                {schemes.map((scheme) => (
                  <SchemeCard
                    key={scheme.id}
                    scheme={scheme}
                    isSaved={savedIds.has(scheme.id)}
                    isAuthenticated={!!userId}
                    onSelect={handleSelectScheme}
                    onSave={handleSaveScheme}
                    onUnsave={handleUnsaveScheme}
                  />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="gb-pagination">
                  <button
                    className="gb-page-btn"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={page === 0}
                  >
                    ← Previous
                  </button>
                  <span className="gb-page-info">Page {page + 1} of {totalPages}</span>
                  <button
                    className="gb-page-btn"
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}

          {/* No results (with active filters) */}
          {!schemesLoading && !schemesError && schemes.length === 0 && !filter.selectedState && (
            <div className="gb-empty-state">
              <div className="gb-empty-state-icon">🌾</div>
              <div className="gb-empty-state-title">No schemes match your filters</div>
              <p className="gb-empty-state-body">
                Try different category or status filters, or clear all filters to see all available schemes.
              </p>
              <button className="gb-btn-secondary" style={{ marginTop: '1rem' }} onClick={resetFilter}>
                Clear Filters
              </button>
            </div>
          )}
        </>
      )}

      {/* ══ Tab: Eligibility Checker ═══════════════════════════════════════════ */}
      {activeTab === 'eligibility' && (
        <EligibilityChecker
          input={eligibility.input}
          onInputChange={eligibility.updateInput}
          results={eligibility.results}
          loading={eligibility.loading}
          error={eligibility.error}
          hasSearched={eligibility.hasSearched}
          onCheck={eligibility.checkEligibility}
          onReset={eligibility.reset}
          onSelectScheme={handleSelectSchemeById}
        />
      )}

      {/* ══ Tab: Subsidy Calculator ════════════════════════════════════════════ */}
      {activeTab === 'calculator' && (
        <SubsidyCalculator
          schemes={schemes}
          input={calculator.input}
          onInputChange={calculator.updateInput}
          result={calculator.result}
          loading={calculator.loading}
          onCalculate={calculator.calculate}
          onReset={calculator.reset}
        />
      )}

      {/* ══ Tab: Saved Schemes ══════════════════════════════════════════════════ */}
      {activeTab === 'saved' && (
        <SavedSchemes
          saved={saved}
          loading={savedLoading}
          error={savedError}
          isAuthenticated={!!userId}
          onLoginPrompt={onLoginPrompt}
          onRemove={removeSaved}
          onSelect={handleSelectSchemeById}
        />
      )}

      {/* ── Scheme Detail Modal ─────────────────────────────────────────────── */}
      {selectedSchemeId && (
        detailLoading
          ? (
            <div className="gb-modal-overlay" onClick={handleCloseDetail}>
              <div className="gb-modal" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}>
                <div style={{ textAlign: 'center', color: '#50634e' }}>
                  <div style={{ width: '2rem', height: '2rem', border: '3px solid #cdecae', borderTopColor: '#4c6635', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem' }} />
                  Loading scheme details…
                </div>
              </div>
            </div>
          )
          : detailScheme && (
            <SchemeDetails
              scheme={detailScheme}
              isSaved={savedIds.has(detailScheme.id)}
              isAuthenticated={!!userId}
              onClose={handleCloseDetail}
              onSave={handleSaveScheme}
              onUnsave={handleUnsaveScheme}
            />
          )
      )}
    </div>
  );
};
