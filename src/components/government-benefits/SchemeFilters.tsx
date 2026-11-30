// ─── SchemeFilters.tsx ────────────────────────────────────────────────────────
// Search bar + state/district selector + government level filter.

import React from 'react';
import { Search } from 'lucide-react';
import { INDIAN_STATES } from '../../types/government-schemes';
import type { SchemeFilter } from '../../types/government-schemes';

interface SchemeFiltersProps {
  filter: SchemeFilter;
  onFilterChange: (partial: Partial<SchemeFilter>) => void;
  onReset: () => void;
}

export const SchemeFilters: React.FC<SchemeFiltersProps> = ({ filter, onFilterChange, onReset }) => {
  const hasActiveFilters =
    filter.searchQuery ||
    filter.selectedState ||
    filter.selectedDistrict ||
    filter.governmentLevel !== 'all' ||
    filter.statusFilter !== 'all';

  return (
    <div className="gb-filter-bar">
      {/* Search input */}
      <div className="gb-search-wrapper">
        <Search className="gb-search-icon" />
        <input
          type="text"
          className="gb-search-input"
          placeholder="Search schemes by name or keyword…"
          value={filter.searchQuery}
          onChange={(e) => onFilterChange({ searchQuery: e.target.value })}
          aria-label="Search schemes"
        />
      </div>

      {/* Dropdowns row */}
      <div className="gb-filter-row">
        {/* State selector */}
        <select
          className="gb-select"
          value={filter.selectedState}
          onChange={(e) => onFilterChange({ selectedState: e.target.value, selectedDistrict: '' })}
          aria-label="Select state"
        >
          <option value="">All States & UTs</option>
          <optgroup label="States">
            {INDIAN_STATES.filter((s) => s.type === 'state').map((s) => (
              <option key={s.code} value={s.name}>{s.name}</option>
            ))}
          </optgroup>
          <optgroup label="Union Territories">
            {INDIAN_STATES.filter((s) => s.type === 'ut').map((s) => (
              <option key={s.code} value={s.name}>{s.name}</option>
            ))}
          </optgroup>
        </select>

        {/* Government level */}
        <select
          className="gb-select"
          value={filter.governmentLevel}
          onChange={(e) => onFilterChange({ governmentLevel: e.target.value as SchemeFilter['governmentLevel'] })}
          aria-label="Government level"
        >
          <option value="all">Central + State</option>
          <option value="Central">Central Government</option>
          <option value="State">State Government</option>
          <option value="District">District Level</option>
        </select>

        {/* Status filter */}
        <select
          className="gb-select"
          value={filter.statusFilter}
          onChange={(e) => onFilterChange({ statusFilter: e.target.value as SchemeFilter['statusFilter'] })}
          aria-label="Application status"
        >
          <option value="all">All Status</option>
          <option value="open">Open</option>
          <option value="year_round">Year Round</option>
          <option value="seasonal">Seasonal</option>
          <option value="upcoming">Upcoming</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {hasActiveFilters && (
        <button
          onClick={onReset}
          style={{ alignSelf: 'flex-start', fontSize: '0.775rem', color: '#ba1a1a', background: 'none', border: 'none', cursor: 'pointer', padding: '0.1rem 0', textDecoration: 'underline' }}
        >
          Clear all filters
        </button>
      )}
    </div>
  );
};
