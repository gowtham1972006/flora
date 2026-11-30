// ─── SchemeCard.tsx ───────────────────────────────────────────────────────────
// Displays a single government scheme in the list view.
// No external state; purely presentational.

import React from 'react';
import { Bookmark, BookmarkCheck, ExternalLink } from 'lucide-react';
import type { GovernmentScheme } from '../../types/government-schemes';
import { BENEFIT_CATEGORIES } from '../../types/government-schemes';

interface SchemeCardProps {
  scheme: GovernmentScheme;
  isSaved: boolean;
  isAuthenticated: boolean;
  onSelect: (scheme: GovernmentScheme) => void;
  onSave: (schemeId: string) => void;
  onUnsave: (schemeId: string) => void;
}

const GOV_LEVEL_CLASS: Record<string, string> = {
  Central:  'gb-badge gb-badge-gov-central',
  State:    'gb-badge gb-badge-gov-state',
  District: 'gb-badge gb-badge-gov-district',
};

const STATUS_CLASS: Record<string, string> = {
  open:               'gb-badge gb-badge-status-open',
  year_round:         'gb-badge gb-badge-status-year_round',
  upcoming:           'gb-badge gb-badge-status-upcoming',
  seasonal:           'gb-badge gb-badge-status-seasonal',
  closed:             'gb-badge gb-badge-status-closed',
  under_verification: 'gb-badge gb-badge-status-under_verification',
  discontinued:       'gb-badge gb-badge-status-discontinued',
};

const STATUS_LABELS: Record<string, string> = {
  open:               'Open',
  year_round:         'Year Round',
  upcoming:           'Upcoming',
  seasonal:           'Seasonal',
  closed:             'Closed',
  under_verification: 'Under Verification',
  discontinued:       'Discontinued',
};

export const SchemeCard: React.FC<SchemeCardProps> = ({
  scheme,
  isSaved,
  isAuthenticated,
  onSelect,
  onSave,
  onUnsave,
}) => {
  const catMeta = BENEFIT_CATEGORIES.find((c) => c.id === scheme.benefit_category);
  const icon = catMeta?.icon ?? '🌾';

  const handleBookmark = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) return;
    if (isSaved) onUnsave(scheme.id); else onSave(scheme.id);
  };

  return (
    <div className="gb-scheme-card" onClick={() => onSelect(scheme)}>
      <div className="gb-scheme-card-top">
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', flex: 1 }}>
          <span style={{ fontSize: '1.25rem', flexShrink: 0, marginTop: '0.1rem' }}>{icon}</span>
          <div>
            <div className="gb-scheme-card-title">{scheme.scheme_name}</div>
            <div className="gb-scheme-card-desc">{scheme.short_description}</div>
          </div>
        </div>
        {isAuthenticated && (
          <button
            className={`gb-bookmark-btn${isSaved ? ' saved' : ''}`}
            onClick={handleBookmark}
            aria-label={isSaved ? 'Remove from saved schemes' : 'Save this scheme'}
            title={isSaved ? 'Remove from saved' : 'Save scheme'}
          >
            {isSaved
              ? <BookmarkCheck className="w-4 h-4" />
              : <Bookmark className="w-4 h-4" />
            }
          </button>
        )}
      </div>

      <div className="gb-scheme-card-footer">
        <span className={GOV_LEVEL_CLASS[scheme.government_level] ?? 'gb-badge'}>
          {scheme.government_level}
        </span>
        <span className={STATUS_CLASS[scheme.scheme_status] ?? 'gb-badge'}>
          {STATUS_LABELS[scheme.scheme_status] ?? scheme.scheme_status}
        </span>
        {scheme.department && (
          <span style={{ fontSize: '0.7rem', color: '#7a8a6e', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {scheme.department.split(',')[0]}
          </span>
        )}
        <ExternalLink className="w-3.5 h-3.5" style={{ color: '#7a8a6e', marginLeft: 'auto', flexShrink: 0 }} />
      </div>

      {scheme.last_verified_at && (
        <div style={{ marginTop: '0.5rem' }}>
          <span className="gb-verified-chip">
            ✓ Verified {new Date(scheme.last_verified_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
          </span>
        </div>
      )}
    </div>
  );
};
