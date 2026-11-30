// ─── SavedSchemes.tsx ─────────────────────────────────────────────────────────
// Displays bookmarked government schemes for authenticated users.

import React from 'react';
import { Bookmark, Trash2, ExternalLink, LogIn } from 'lucide-react';
import type { FarmerSavedScheme } from '../../types/government-schemes';
import { BENEFIT_CATEGORIES } from '../../types/government-schemes';

interface SavedSchemesProps {
  saved: FarmerSavedScheme[];
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  onLoginPrompt: () => void;
  onRemove: (schemeId: string) => void;
  onSelect: (schemeId: string) => void;
}

export const SavedSchemes: React.FC<SavedSchemesProps> = ({
  saved,
  loading,
  error,
  isAuthenticated,
  onLoginPrompt,
  onRemove,
  onSelect,
}) => {
  if (!isAuthenticated) {
    return (
      <div className="gb-empty-state">
        <div className="gb-empty-state-icon"><Bookmark className="w-10 h-10 mx-auto text-[#8ba870]" /></div>
        <div className="gb-empty-state-title">Log in to save schemes</div>
        <p className="gb-empty-state-body">
          Save government schemes you are interested in and access them anytime from this tab.
        </p>
        <button className="gb-btn-primary" style={{ marginTop: '1rem' }} onClick={onLoginPrompt}>
          <LogIn className="w-4 h-4" />
          Log In to Save Schemes
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="gb-scheme-list">
        {[1, 2, 3].map((i) => (
          <div key={i} className="gb-skeleton gb-skeleton-card" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="gb-empty-state">
        <div className="gb-empty-state-icon">⚠️</div>
        <div className="gb-empty-state-title">Could not load saved schemes</div>
        <p className="gb-empty-state-body">{error}</p>
      </div>
    );
  }

  if (saved.length === 0) {
    return (
      <div className="gb-empty-state">
        <div className="gb-empty-state-icon"><Bookmark className="w-10 h-10 mx-auto text-[#8ba870]" /></div>
        <div className="gb-empty-state-title">No saved schemes yet</div>
        <p className="gb-empty-state-body">
          Browse the schemes list and tap the bookmark icon to save schemes you want to refer to later.
        </p>
      </div>
    );
  }

  return (
    <div className="gb-scheme-list">
      {saved.map((item) => {
        const scheme = item.scheme;
        if (!scheme) return null;
        const catMeta = BENEFIT_CATEGORIES.find((c) => c.id === scheme.benefit_category);
        return (
          <div key={item.id} className="gb-scheme-card" onClick={() => onSelect(scheme.id)}>
            <div className="gb-scheme-card-top">
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', flex: 1 }}>
                <span style={{ fontSize: '1.25rem', flexShrink: 0 }}>{catMeta?.icon ?? '🌾'}</span>
                <div>
                  <div className="gb-scheme-card-title">{scheme.scheme_name}</div>
                  <div className="gb-scheme-card-desc">{scheme.short_description}</div>
                </div>
              </div>
              <button
                className="gb-bookmark-btn"
                onClick={(e) => { e.stopPropagation(); onRemove(scheme.id); }}
                aria-label="Remove from saved"
                title="Remove from saved"
              >
                <Trash2 className="w-4 h-4" style={{ color: '#ba1a1a' }} />
              </button>
            </div>
            <div className="gb-scheme-card-footer">
              <span style={{ fontSize: '0.7rem', color: '#7a8a6e' }}>
                Saved {new Date(item.saved_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
              <ExternalLink className="w-3.5 h-3.5" style={{ color: '#7a8a6e', marginLeft: 'auto' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
