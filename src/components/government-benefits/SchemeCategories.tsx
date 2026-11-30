// ─── SchemeCategories.tsx ─────────────────────────────────────────────────────
// Horizontally scrollable category filter pill row.

import React from 'react';
import { BENEFIT_CATEGORIES } from '../../types/government-schemes';
import type { BenefitCategory } from '../../types/government-schemes';

interface SchemeCategoriesProps {
  selected: BenefitCategory | 'all';
  onSelect: (cat: BenefitCategory | 'all') => void;
}

export const SchemeCategories: React.FC<SchemeCategoriesProps> = ({ selected, onSelect }) => {
  return (
    <div className="gb-category-scroll" role="list" aria-label="Scheme categories">
      {BENEFIT_CATEGORIES.map((cat) => (
        <button
          key={cat.id}
          role="listitem"
          className={`gb-category-pill${selected === cat.id ? ' active' : ''}`}
          onClick={() => onSelect(cat.id as BenefitCategory | 'all')}
          aria-pressed={selected === cat.id}
          title={cat.description}
        >
          <span>{cat.icon}</span>
          <span>{cat.label}</span>
        </button>
      ))}
    </div>
  );
};
