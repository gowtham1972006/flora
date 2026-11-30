// ─── SchemeDetails.tsx ────────────────────────────────────────────────────────
// Full-detail modal for a government scheme.
// Displays all 20 required fields per the spec.

import React, { useEffect } from 'react';
import { X, ExternalLink, BookmarkCheck, Bookmark, AlertTriangle, CheckCircle } from 'lucide-react';
import type { GovernmentScheme, ApplicationStep } from '../../types/government-schemes';
import { SCHEME_GLOSSARY } from '../../types/government-schemes';

interface SchemeDetailsProps {
  scheme: GovernmentScheme;
  isSaved: boolean;
  isAuthenticated: boolean;
  onClose: () => void;
  onSave: (id: string) => void;
  onUnsave: (id: string) => void;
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
  open: 'Open for Applications', year_round: 'Available Year Round',
  upcoming: 'Upcoming', seasonal: 'Seasonal',
  closed: 'Currently Closed', under_verification: 'Under Verification',
  discontinued: 'Discontinued',
};

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Not specified';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return dateStr; }
}

function formatAmount(amount: GovernmentScheme['benefit_amount']): { display: string; note: string | null } {
  if (!amount || typeof amount !== 'object') return { display: 'Please verify with the official department', note: null };
  const a = amount as {
    type?: string; amount?: number; percentage?: number;
    unit?: string; maxAmount?: number; currency?: string; notes?: string;
  };
  if (a.type === 'unverified' || !a.type) {
    return { display: 'Amount not yet verified', note: a.notes ?? null };
  }
  if (a.type === 'fixed' && a.amount !== undefined) {
    const currency = a.currency ?? 'INR';
    return {
      display: `₹${a.amount.toLocaleString('en-IN')} ${a.unit ?? ''}`.trim(),
      note: a.notes ?? null,
    };
  }
  if (a.type === 'percentage' && a.percentage !== undefined) {
    return {
      display: `${a.percentage}% subsidy${a.maxAmount ? ` (max ₹${a.maxAmount.toLocaleString('en-IN')})` : ''}`,
      note: a.notes ?? null,
    };
  }
  if (a.type === 'variable') {
    return { display: 'Variable – depends on crop, state, and farmer category', note: a.notes ?? null };
  }
  return { display: 'Please confirm with the official department', note: a.notes ?? null };
}

export const SchemeDetails: React.FC<SchemeDetailsProps> = ({
  scheme,
  isSaved,
  isAuthenticated,
  onClose,
  onSave,
  onUnsave,
}) => {
  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  // Prevent body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const amountDisplay = formatAmount(scheme.benefit_amount);
  const eligibility = scheme.eligibility as {
    landHolding?: string[];
    farmerCategories?: string[];
    crops?: string[];
    aadhaarRequired?: boolean;
    bankAccountRequired?: boolean;
    otherConditions?: string[];
  };
  const exclusions = Array.isArray(scheme.exclusions) ? scheme.exclusions as string[] : [];
  const documents = Array.isArray(scheme.required_documents) ? scheme.required_documents as string[] : [];
  const appSteps = Array.isArray(scheme.application_steps) ? scheme.application_steps as ApplicationStep[] : [];
  const benefits = Array.isArray(scheme.benefits) ? scheme.benefits as string[] : [];

  // Detect which glossary terms appear in the full description
  const relevantGlossaryTerms = Object.entries(SCHEME_GLOSSARY).filter(([term]) =>
    scheme.full_description.includes(term) || scheme.short_description.includes(term)
  );

  return (
    <div className="gb-modal-overlay" onClick={onClose}>
      <div className="gb-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button className="gb-modal-close" onClick={onClose} aria-label="Close">
          <X className="w-4 h-4" />
        </button>

        {/* 1 & 2: Scheme name and description */}
        <div style={{ marginBottom: '1rem', paddingRight: '2.5rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
            <span className={GOV_LEVEL_CLASS[scheme.government_level] ?? 'gb-badge'}>
              {scheme.government_level} Scheme
            </span>
            <span className={STATUS_CLASS[scheme.scheme_status] ?? 'gb-badge'}>
              {STATUS_LABELS[scheme.scheme_status] ?? scheme.scheme_status}
            </span>
          </div>
          <h2 className="gb-modal-title">{scheme.scheme_name}</h2>
          {/* 4: Department */}
          <p className="gb-modal-dept">{scheme.department}</p>

          {isAuthenticated && (
            <button
              className={`gb-link-btn${isSaved ? '' : ' gb-link-btn-outline'}`}
              onClick={() => isSaved ? onUnsave(scheme.id) : onSave(scheme.id)}
              style={{ marginBottom: '0.75rem' }}
            >
              {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              {isSaved ? 'Saved' : 'Save Scheme'}
            </button>
          )}
        </div>

        {/* 7 & 8: Financial assistance */}
        <div className="gb-amount-box">
          <div className="gb-amount-main">{amountDisplay.display}</div>
          {amountDisplay.note && (
            <div className="gb-amount-note">{amountDisplay.note}</div>
          )}
          {(!scheme.benefit_amount || (scheme.benefit_amount as { type?: string }).type === 'unverified') && (
            <div className="gb-warning-box" style={{ marginTop: '0.5rem' }}>
              <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
              Please confirm the current assistance amount with the official department before making any financial decisions.
            </div>
          )}
        </div>

        {/* 2 (full): Simple explanation */}
        <div className="gb-detail-section">
          <div className="gb-detail-section-title">📋 What is this scheme?</div>
          <div className="gb-detail-section-body">{scheme.full_description || scheme.short_description}</div>
        </div>

        {/* Benefits list */}
        {benefits.length > 0 && (
          <div className="gb-detail-section">
            <div className="gb-detail-section-title">✅ What you can get</div>
            <ul className="gb-detail-list">
              {benefits.map((b, i) => <li key={i}>{b}</li>)}
            </ul>
          </div>
        )}

        {/* 10: Eligibility */}
        <div className="gb-detail-section">
          <div className="gb-detail-section-title">👨‍🌾 Who is eligible?</div>
          <ul className="gb-detail-list">
            {eligibility?.farmerCategories?.map((fc, i) => <li key={i}>{fc}</li>)}
            {eligibility?.aadhaarRequired && <li>Aadhaar card is required</li>}
            {eligibility?.bankAccountRequired && <li>Bank account (linked to Aadhaar) is required</li>}
            {eligibility?.otherConditions?.map((c, i) => <li key={`oc-${i}`}>{c}</li>)}
            {(!eligibility?.farmerCategories?.length && !eligibility?.otherConditions?.length) && (
              <li>Please check eligibility with the official department.</li>
            )}
          </ul>
        </div>

        {/* 11: Exclusions */}
        {exclusions.length > 0 && (
          <div className="gb-detail-section">
            <div className="gb-detail-section-title">🚫 Who is NOT eligible?</div>
            <ul className="gb-detail-list">
              {exclusions.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
        )}

        {/* 12: Required documents */}
        {documents.length > 0 && (
          <div className="gb-detail-section">
            <div className="gb-detail-section-title">📄 Documents you will need</div>
            <ul className="gb-detail-list">
              {documents.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          </div>
        )}

        {/* 13 & 14: Application procedure */}
        {appSteps.length > 0 && (
          <div className="gb-detail-section">
            <div className="gb-detail-section-title">📝 How to apply – step by step</div>
            {appSteps.map((step, i) => (
              <div key={i} className="gb-step-item">
                <div className="gb-step-num">{step.step}</div>
                <div className="gb-step-body">
                  <div className="gb-step-title">
                    {step.title}
                    {step.isOnline && (
                      <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', background: '#dbeafe', color: '#1e40af', padding: '0.1rem 0.4rem', borderRadius: '20px', fontWeight: 600 }}>
                        Online
                      </span>
                    )}
                  </div>
                  <div className="gb-step-desc">{step.description}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 15–19: Dates, URLs, status, verification */}
        <div className="gb-detail-section">
          <div className="gb-detail-section-title">📅 Important dates & status</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.8rem' }}>
            <div>
              <div style={{ fontWeight: 600, color: '#44483e', marginBottom: '0.15rem' }}>Application Opens</div>
              <div style={{ color: '#50634e' }}>{formatDate(scheme.application_start)}</div>
            </div>
            <div>
              <div style={{ fontWeight: 600, color: '#44483e', marginBottom: '0.15rem' }}>Application Closes</div>
              <div style={{ color: '#50634e' }}>{formatDate(scheme.application_end)}</div>
            </div>
            <div>
              <div style={{ fontWeight: 600, color: '#44483e', marginBottom: '0.15rem' }}>Current Status</div>
              <div style={{ color: '#50634e' }}>{STATUS_LABELS[scheme.scheme_status] ?? scheme.scheme_status}</div>
            </div>
            <div>
              <div style={{ fontWeight: 600, color: '#44483e', marginBottom: '0.15rem' }}>Information Verified</div>
              <div style={{ color: '#50634e' }}>{formatDate(scheme.last_verified_at)}</div>
            </div>
          </div>

          {scheme.scheme_status === 'closed' && (
            <div className="gb-warning-box" style={{ marginTop: '0.75rem' }}>
              <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
              Applications for this scheme are currently closed. Please check the official portal for reopening dates.
            </div>
          )}
        </div>

        {/* Official links */}
        <div className="gb-detail-section">
          <div className="gb-detail-section-title">🔗 Official links</div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {scheme.official_url && (
              <a
                href={scheme.official_url}
                target="_blank"
                rel="noopener noreferrer"
                className="gb-link-btn"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Official Application Portal
              </a>
            )}
            {scheme.source_url && scheme.source_url !== scheme.official_url && (
              <a
                href={scheme.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="gb-link-btn gb-link-btn-outline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Information Source
              </a>
            )}
          </div>
          {scheme.last_verified_at && (
            <p style={{ fontSize: '0.7rem', color: '#7a8a6e', marginTop: '0.5rem' }}>
              Information last verified: {formatDate(scheme.last_verified_at)}.
              Scheme details may change — always verify with the official department.
            </p>
          )}
        </div>

        {/* Glossary of relevant terms */}
        {relevantGlossaryTerms.length > 0 && (
          <div className="gb-glossary">
            <div className="gb-glossary-title">📖 Helpful Terms Explained</div>
            {relevantGlossaryTerms.map(([term, def]) => (
              <div key={term} className="gb-glossary-item">
                <div className="gb-glossary-term">{term}</div>
                <div className="gb-glossary-def">{def}</div>
              </div>
            ))}
          </div>
        )}

        {/* Disclaimer */}
        <div className="gb-warning-box" style={{ marginTop: '1rem' }}>
          <strong>Important:</strong> FLORA is an independent agricultural information platform. It is not a government portal.
          Scheme information is provided for guidance only. Applications and final approvals are handled by the respective
          government departments. Always verify current details with the official department before applying.
        </div>
      </div>
    </div>
  );
};
