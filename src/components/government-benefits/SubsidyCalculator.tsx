// ─── SubsidyCalculator.tsx ────────────────────────────────────────────────────
// Subsidy estimation tool. Only calculates when verified data is available.

import React from 'react';
import { Calculator, AlertTriangle } from 'lucide-react';
import { INDIAN_STATES } from '../../types/government-schemes';
import type { SubsidyCalcInput, SubsidyCalcResult, GovernmentScheme } from '../../types/government-schemes';

interface SubsidyCalculatorProps {
  schemes: GovernmentScheme[];
  input: SubsidyCalcInput;
  onInputChange: (partial: Partial<SubsidyCalcInput>) => void;
  result: SubsidyCalcResult | null;
  loading: boolean;
  onCalculate: () => void;
  onReset: () => void;
}

const SUBSIDY_APPLICABLE_CATEGORIES = ['machinery_subsidy', 'irrigation', 'horticulture', 'loans_credit', 'seeds_fertilizers'];

export const SubsidyCalculator: React.FC<SubsidyCalculatorProps> = ({
  schemes,
  input,
  onInputChange,
  result,
  loading,
  onCalculate,
  onReset,
}) => {
  const subsidySchemes = schemes.filter((s) => SUBSIDY_APPLICABLE_CATEGORIES.includes(s.benefit_category));
  const isReady = !!input.schemeId && !!input.state && input.projectCost > 0;

  return (
    <div className="gb-checker-card">
      <div className="gb-checker-title">🧮 Subsidy Estimator</div>
      <p className="gb-checker-sub">
        Estimate the government subsidy for equipment or infrastructure costs.
        Calculations are shown only when verified scheme data is available.
        Always confirm with the official department before making financial decisions.
      </p>

      <div className="gb-form-grid">
        {/* Scheme selector */}
        <div className="gb-form-field" style={{ gridColumn: '1 / -1' }}>
          <label className="gb-form-label" htmlFor="calc-scheme">Select Scheme *</label>
          <select
            id="calc-scheme"
            className="gb-select"
            value={input.schemeId}
            onChange={(e) => onInputChange({ schemeId: e.target.value })}
          >
            <option value="">Choose a scheme</option>
            {subsidySchemes.length === 0
              ? <option disabled value="">Loading schemes…</option>
              : subsidySchemes.map((s) => (
                  <option key={s.id} value={s.id}>{s.scheme_name}</option>
                ))
            }
          </select>
        </div>

        {/* State */}
        <div className="gb-form-field">
          <label className="gb-form-label" htmlFor="calc-state">Your State *</label>
          <select
            id="calc-state"
            className="gb-select"
            value={input.state}
            onChange={(e) => onInputChange({ state: e.target.value })}
          >
            <option value="">Select state</option>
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
        </div>

        {/* Farmer category */}
        <div className="gb-form-field">
          <label className="gb-form-label" htmlFor="calc-farmer">Farmer Category</label>
          <select
            id="calc-farmer"
            className="gb-select"
            value={input.farmerCategory}
            onChange={(e) => onInputChange({ farmerCategory: e.target.value as SubsidyCalcInput['farmerCategory'] })}
          >
            <option value="">Select or skip</option>
            <option value="marginal">Marginal (less than 1 hectare)</option>
            <option value="small">Small (1–2 hectares)</option>
            <option value="other">Other (more than 2 hectares)</option>
            <option value="tenant_lease">Tenant / Lease Farmer</option>
          </select>
        </div>

        {/* Project cost */}
        <div className="gb-form-field" style={{ gridColumn: '1 / -1' }}>
          <label className="gb-form-label" htmlFor="calc-cost">Equipment / Project Cost (₹) *</label>
          <input
            id="calc-cost"
            type="number"
            min="0"
            step="1000"
            className="gb-search-input"
            style={{ paddingLeft: '0.75rem' }}
            placeholder="Enter cost in Indian Rupees (e.g. 100000)"
            value={input.projectCost || ''}
            onChange={(e) => onInputChange({ projectCost: parseFloat(e.target.value) || 0 })}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
        <button
          className="gb-btn-primary"
          onClick={onCalculate}
          disabled={!isReady || loading}
        >
          {loading
            ? <><span style={{ width: '1rem', height: '1rem', border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} /> Calculating…</>
            : <><Calculator className="w-4 h-4" /> Estimate Subsidy</>
          }
        </button>
        {result && (
          <button className="gb-btn-secondary" onClick={onReset}>Reset</button>
        )}
      </div>

      {/* Result */}
      {result && (
        <>
          {result.isVerified && result.estimatedSubsidy !== null ? (
            <div className="gb-calc-result">
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#166534', marginBottom: '0.5rem' }}>
                ESTIMATED BREAKDOWN
              </div>
              <div className="gb-calc-row">
                <span className="gb-calc-label">Project Cost</span>
                <span className="gb-calc-value">₹{input.projectCost.toLocaleString('en-IN')}</span>
              </div>
              <div className="gb-calc-row">
                <span className="gb-calc-label">Subsidy Rate</span>
                <span className="gb-calc-value">{result.subsidyRate}%</span>
              </div>
              <div className="gb-calc-row">
                <span className="gb-calc-label">Estimated Government Subsidy</span>
                <span className="gb-calc-value" style={{ color: '#166534' }}>
                  ₹{result.estimatedSubsidy.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="gb-calc-row">
                <span className="gb-calc-label">Your Estimated Contribution</span>
                <span className="gb-calc-value" style={{ color: '#191c1b' }}>
                  ₹{result.farmerContribution?.toLocaleString('en-IN')}
                </span>
              </div>
              {result.maxEligibleAssistance !== null && (
                <div className="gb-calc-row">
                  <span className="gb-calc-label">Maximum Eligible Assistance</span>
                  <span className="gb-calc-value">₹{result.maxEligibleAssistance.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="gb-calc-note">
                ⚠️ <strong>This is an estimate only</strong> — not a guaranteed payment.
                Actual subsidy depends on government approval, budget availability, and official notifications.
                Always confirm with the official department before purchasing equipment.
              </div>
            </div>
          ) : (
            <div className="gb-warning-box" style={{ marginTop: '1rem' }}>
              <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
              {result.explanation}
            </div>
          )}
        </>
      )}
    </div>
  );
};
