// ─── EligibilityChecker.tsx ───────────────────────────────────────────────────
// Smart form-based eligibility matching tool.
// Never asks for Aadhaar, bank details, or passwords.

import React from 'react';
import { Search, RefreshCw, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { INDIAN_STATES } from '../../types/government-schemes';
import type { EligibilityInput, EligibilityResult } from '../../types/government-schemes';

interface EligibilityCheckerProps {
  input: EligibilityInput;
  onInputChange: (partial: Partial<EligibilityInput>) => void;
  results: EligibilityResult[];
  loading: boolean;
  error: string | null;
  hasSearched: boolean;
  onCheck: () => void;
  onReset: () => void;
  onSelectScheme: (schemeId: string) => void;
}

const MATCH_STATUS_CONFIG = {
  eligible: {
    icon: <CheckCircle className="w-3.5 h-3.5" />,
    label: 'POTENTIALLY ELIGIBLE',
    className: 'gb-elig-result eligible',
    labelClass: 'gb-elig-status-label eligible',
  },
  more_info_needed: {
    icon: <Info className="w-3.5 h-3.5" />,
    label: 'ADDITIONAL INFORMATION NEEDED',
    className: 'gb-elig-result more_info_needed',
    labelClass: 'gb-elig-status-label more_info_needed',
  },
  not_matching: {
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
    label: 'DOES NOT CURRENTLY MATCH',
    className: 'gb-elig-result not_matching',
    labelClass: 'gb-elig-status-label not_matching',
  },
};

const CROPS = [
  'Paddy (Rice)', 'Wheat', 'Maize', 'Millets', 'Sorghum', 'Pearl Millet',
  'Groundnut', 'Soybean', 'Sunflower', 'Cotton', 'Sugarcane',
  'Banana', 'Coconut', 'Mango', 'Tomato', 'Onion', 'Potato',
  'Turmeric', 'Chilli', 'Ginger', 'Vegetables', 'Pulses (Lentils/Dals)',
  'Other Horticulture',
];

const FARMING_ACTIVITIES = [
  'Crop Cultivation', 'Horticulture', 'Dairying / Cattle Rearing',
  'Poultry Farming', 'Fisheries / Aquaculture', 'Goat / Sheep Farming',
  'Beekeeping', 'Sericulture (Silk)', 'Other',
];

const IRRIGATION_METHODS = [
  'Rain-fed (no irrigation)', 'Canal / Flood Irrigation',
  'Drip Irrigation', 'Sprinkler Irrigation', 'Borewell / Groundwater',
  'Farm Pond', 'Mixed / Not sure',
];

export const EligibilityChecker: React.FC<EligibilityCheckerProps> = ({
  input,
  onInputChange,
  results,
  loading,
  error,
  hasSearched,
  onCheck,
  onReset,
  onSelectScheme,
}) => {
  const isReady = !!input.state;

  return (
    <div className="gb-checker-card">
      <div className="gb-checker-title">🔍 Find Government Schemes for Your Farm</div>
      <p className="gb-checker-sub">
        Tell us about your farming situation and we will show which schemes may apply to you.
        This is a guidance tool — final eligibility is decided by the government department.
      </p>

      <div className="gb-form-grid">
        {/* State */}
        <div className="gb-form-field">
          <label className="gb-form-label" htmlFor="elig-state">State / Union Territory *</label>
          <select
            id="elig-state"
            className="gb-select"
            value={input.state}
            onChange={(e) => onInputChange({ state: e.target.value, district: '' })}
          >
            <option value="">Select your state</option>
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

        {/* Crop */}
        <div className="gb-form-field">
          <label className="gb-form-label" htmlFor="elig-crop">Main Crop</label>
          <select
            id="elig-crop"
            className="gb-select"
            value={input.crop}
            onChange={(e) => onInputChange({ crop: e.target.value })}
          >
            <option value="">Select or skip</option>
            {CROPS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Land Holding */}
        <div className="gb-form-field">
          <label className="gb-form-label" htmlFor="elig-land">Landholding Category</label>
          <select
            id="elig-land"
            className="gb-select"
            value={input.landHolding}
            onChange={(e) => onInputChange({ landHolding: e.target.value as EligibilityInput['landHolding'] })}
          >
            <option value="">Select or skip</option>
            <option value="marginal">Marginal Farmer (less than 1 hectare)</option>
            <option value="small">Small Farmer (1–2 hectares)</option>
            <option value="other">Other Farmer (more than 2 hectares)</option>
            <option value="tenant_lease">Tenant / Lease Farmer</option>
            <option value="not_sure">Not sure</option>
          </select>
        </div>

        {/* Farming Activity */}
        <div className="gb-form-field">
          <label className="gb-form-label" htmlFor="elig-activity">Farming Activity</label>
          <select
            id="elig-activity"
            className="gb-select"
            value={input.farmingActivity}
            onChange={(e) => onInputChange({ farmingActivity: e.target.value })}
          >
            <option value="">Select or skip</option>
            {FARMING_ACTIVITIES.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        {/* Irrigation */}
        <div className="gb-form-field">
          <label className="gb-form-label" htmlFor="elig-irr">Irrigation Method</label>
          <select
            id="elig-irr"
            className="gb-select"
            value={input.irrigationMethod}
            onChange={(e) => onInputChange({ irrigationMethod: e.target.value })}
          >
            <option value="">Select or skip</option>
            {IRRIGATION_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        {/* Assistance type */}
        <div className="gb-form-field">
          <label className="gb-form-label" htmlFor="elig-assist">Type of Assistance Needed</label>
          <select
            id="elig-assist"
            className="gb-select"
            value={input.assistanceType}
            onChange={(e) => onInputChange({ assistanceType: e.target.value as EligibilityInput['assistanceType'] })}
          >
            <option value="">Any / All</option>
            <option value="financial">Financial Assistance</option>
            <option value="equipment_subsidy">Equipment / Machinery Subsidy</option>
            <option value="irrigation">Irrigation Support</option>
            <option value="crop_insurance">Crop Insurance</option>
            <option value="seeds_fertilizers">Seeds & Fertilizers</option>
            <option value="horticulture">Horticulture Support</option>
            <option value="livestock_dairy">Livestock & Dairy</option>
            <option value="agri_infrastructure">Agricultural Infrastructure</option>
            <option value="agri_loans">Agricultural Loans</option>
          </select>
        </div>
      </div>

      {/* Buttons */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button
          className="gb-btn-primary"
          onClick={onCheck}
          disabled={!isReady || loading}
        >
          {loading
            ? <><span style={{ width: '1rem', height: '1rem', border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} /> Checking…</>
            : <><Search className="w-4 h-4" /> Find Schemes</>
          }
        </button>
        {hasSearched && (
          <button className="gb-btn-secondary" onClick={onReset}>
            <RefreshCw className="w-4 h-4" /> Reset
          </button>
        )}
      </div>

      {/* Disclaimer */}
      <div className="gb-warning-box" style={{ marginTop: '1rem' }}>
        <strong>Important:</strong> These results are preliminary guidance based on the information you provided.
        Final eligibility and approval are determined by the responsible government department.
        FLORA does not apply for schemes on your behalf.
      </div>

      {/* Error */}
      {error && (
        <div className="gb-warning-box" style={{ marginTop: '0.75rem' }}>
          <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
          {error}
        </div>
      )}

      {/* Results */}
      {hasSearched && !loading && (
        <div style={{ marginTop: '1.25rem' }}>
          {results.length === 0 ? (
            <div className="gb-not-available">
              <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>🌾</div>
              <div style={{ fontWeight: 600, marginBottom: '0.4rem' }}>No matching schemes found</div>
              <div>
                No verified schemes currently match your selections for <strong>{input.state}</strong>.
                Please check the official state agriculture department portal or try different filters.
              </div>
              {input.state && (
                <div style={{ marginTop: '0.75rem' }}>
                  {INDIAN_STATES.find((s) => s.name === input.state)?.officialPortal && (
                    <a
                      href={INDIAN_STATES.find((s) => s.name === input.state)!.officialPortal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gb-link-btn"
                      style={{ display: 'inline-flex', fontSize: '0.8rem' }}
                    >
                      <Search className="w-3.5 h-3.5" />
                      {input.state} Official Agriculture Portal
                    </a>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div>
              <div style={{ fontSize: '0.8rem', color: '#50634e', marginBottom: '0.75rem', fontWeight: 500 }}>
                Found {results.length} scheme{results.length !== 1 ? 's' : ''} — tap a scheme to view full details
              </div>
              {results.map(({ scheme, matchStatus, reasons }) => {
                const config = MATCH_STATUS_CONFIG[matchStatus];
                return (
                  <div
                    key={scheme.id}
                    className={config.className}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelectScheme(scheme.id)}
                  >
                    <div className={config.labelClass}>
                      {config.icon}
                      {config.label}
                    </div>
                    <div className="gb-elig-scheme-name">{scheme.scheme_name}</div>
                    <div className="gb-elig-reasons">
                      {reasons.map((r, i) => <div key={i}>• {r}</div>)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
