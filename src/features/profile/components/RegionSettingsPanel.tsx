// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> src/features/profile/README.md
import { showSaveSuccess } from '../../../components/feedback/SaveNotice';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../../store/useAuthStore';
import { geocodeLocationName, geocodeCountryName, type GeocodeResult } from '../../../services/location/geocode';
import { APP_PROFILE_JELLY_BUTTON_STYLE } from '../../../lib/modalTheme';

interface RegionSettingsPanelProps {
  onClose: () => void;
}

function detectUiLang(i18nLang: string | undefined): 'zh' | 'en' | 'it' {
  const normalized = (i18nLang || 'en').toLowerCase();
  if (normalized.startsWith('zh')) return 'zh';
  if (normalized.startsWith('it')) return 'it';
  return 'en';
}

export const RegionSettingsPanel: React.FC<RegionSettingsPanelProps> = ({ onClose }) => {
  const { t, i18n } = useTranslation();
  const { user, updateLocationMetadata } = useAuthStore();
  const lang = detectUiLang(i18n.language);

  const savedLocationLabel = useMemo(() => {
    const metadata = user?.user_metadata;
    if (!metadata) return '';
    if (typeof metadata.location_label === 'string' && metadata.location_label.trim()) {
      return metadata.location_label.trim();
    }
    if (typeof metadata.country_code === 'string' && metadata.country_code.trim()) {
      return metadata.country_code.trim().toUpperCase();
    }
    return '';
  }, [user]);

  const [query, setQuery] = useState(savedLocationLabel);
  const [isSaving, setIsSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [countryFallback, setCountryFallback] = useState<GeocodeResult | null>(null);

  const saveGeocodeResult = async (geocode: GeocodeResult) => {
    const { error } = await updateLocationMetadata({
      countryCode: geocode.countryCode,
      latitude: geocode.latitude,
      longitude: geocode.longitude,
      locationLabel: geocode.label,
      source: 'manual_geocode',
    });
    if (error) {
      setErrorText(t('profile_region_save_error'));
      return false;
    }
    showSaveSuccess();
    return true;
  };

  const handleSaveByQuery = async () => {
    const normalized = query.trim();
    if (!normalized || isSaving) return;

    setErrorText(null);
    setCountryFallback(null);
    setIsSaving(true);
    try {
      const geocode = await geocodeLocationName(normalized, lang);
      if (geocode) {
        const saved = await saveGeocodeResult(geocode);
        if (saved) onClose();
        return;
      }

      const countryCandidate = await geocodeCountryName(normalized, lang);
      if (!countryCandidate) {
        setErrorText(t('profile_region_not_found'));
        return;
      }

      setCountryFallback(countryCandidate);
      setErrorText(t('profile_region_not_found'));
    } catch {
      setErrorText(t('profile_region_save_error'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCountryFallback = async () => {
    if (!countryFallback || isSaving) return;
    setErrorText(null);
    setIsSaving(true);
    try {
      const saved = await saveGeocodeResult(countryFallback);
      if (saved) onClose();
    } catch {
      setErrorText(t('profile_region_save_error'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="px-4 pb-3 pt-1">
      <div className="mt-2 flex items-center gap-2">
        <input
          type="text"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (countryFallback) setCountryFallback(null);
            if (errorText) setErrorText(null);
          }}
          placeholder={t('profile_region_placeholder')}
          className="app-form-text min-h-9 flex-1 rounded-lg border border-[#CBE7D7] bg-white/85 px-3 text-slate-700 outline-none"
        />
        <button
          type="button"
          onClick={handleSaveByQuery}
          disabled={isSaving || !query.trim()}
          className="app-caption app-hit-target-44 min-h-9 rounded-[50px] border border-transparent px-4 font-semibold text-[#5F7A63] disabled:opacity-60"
          style={APP_PROFILE_JELLY_BUTTON_STYLE}
        >
          {isSaving ? t('profile_region_saving') : t('profile_region_save')}
        </button>
      </div>

      {errorText ? <p className="app-caption mt-2 text-red-500">{errorText}</p> : null}

      {countryFallback ? (
        <div className="mt-2 rounded-lg border border-[#CBE7D7] bg-white/80 p-2.5">
          <p className="app-caption text-slate-600">
            {t('profile_region_country_fallback_hint', { value: countryFallback.label })}
          </p>
          <button
            type="button"
            onClick={handleSaveCountryFallback}
            disabled={isSaving}
            className="app-caption app-hit-target-44 mt-2 min-h-8 rounded-[50px] border border-transparent px-3 font-semibold text-[#5F7A63] disabled:opacity-60"
            style={APP_PROFILE_JELLY_BUTTON_STYLE}
          >
            {isSaving ? t('profile_region_saving') : t('profile_region_save_country')}
          </button>
        </div>
      ) : null}
    </div>
  );
};
