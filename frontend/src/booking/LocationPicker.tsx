import React, { useEffect, useId, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents, ZoomControl } from 'react-leaflet';
import L from 'leaflet';
import { useTranslations } from 'next-intl';
import { ADDIS_NEIGHBORHOODS } from '@shared/data/mockServices';
import { Check, ChevronDown, LoaderCircle, LocateFixed, MapPin } from 'lucide-react';
import { AREA_CENTRES, areaAfterPin, filterAreas, settleArea, type LatLng } from './areas';
import type { LocationMethod } from './draft';
import { LANDMARK_MAX } from './validation';
import { FieldError, errorId, fieldClass, labelClass } from './steps/StepHeading';

export type AddressValue = {
  /** Optional; the API receives it as the address, or the area's name when it is empty. */
  landmark: string;
  area: string;
  latitude: number | null;
  longitude: number | null;
  method: LocationMethod;
};

type Props = {
  value: AddressValue;
  onChange: (patch: Partial<AddressValue>) => void;
  areaLabel: (area: string) => string;
  /** Translated messages for the area and landmark fields. */
  errors: { area?: string; landmark?: string };
  onAreaBlur: () => void;
  onLandmarkBlur: () => void;
};

const ADDIS: LatLng = [9.012, 38.758];
const MAP_TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const MAP_TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
// The tip of the teardrop (index.css .meraki-map-pin) marks the point, not its centre.
const pinIcon = L.divIcon({
  className: 'meraki-map-pin',
  html: '<span></span>',
  iconSize: [26, 26],
  iconAnchor: [13, 31],
});

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Step 2's address, top to bottom: "Your area" (required; a searchable list of the areas we serve), an
 * optional nearest landmark, then "Use my current location" and an optional map for an exact pin. A pin
 * fills in the nearest area, which the customer can still change. Everything works without a geocoding key.
 */
export const LocationPicker: React.FC<Props> = ({ value, onChange, areaLabel, errors, onAreaBlur, onLandmarkBlur }) => {
  const t = useTranslations('booking.location');
  const listId = useId();
  // While the customer types, the field shows their text; otherwise it shows the chosen area's name.
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const [mapOpen, setMapOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');
  // Moves the map to the pin when it came from the device, not from the customer's own tap or drag.
  const [focusKey, setFocusKey] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const areaRef = useRef<HTMLInputElement>(null);
  // The list's height, kept to the room between the field and the sticky bottom bar on a phone.
  const [listMax, setListMax] = useState<number>();

  const pin: LatLng | null =
    value.latitude !== null && value.longitude !== null ? [value.latitude, value.longitude] : null;
  const shown = query ?? (value.area ? areaLabel(value.area) : '');
  const matches = filterAreas(query ?? '', ADDIS_NEIGHBORHOODS, areaLabel);

  // Keep the highlighted option in view when the arrow keys move past the list's edge.
  useEffect(() => {
    if (highlight < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${highlight}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [highlight]);

  // On a phone the field sits near the sticky bottom bar, which cut the list off. When the list opens,
  // bring the field up if there is little room below it, and keep the list inside the room that is left.
  useEffect(() => {
    if (!open) return;
    const roomBelow = () => {
      const input = areaRef.current;
      if (!input) return 0;
      const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--meraki-bottom-bar')) || 0;
      return window.innerHeight - bar - input.getBoundingClientRect().bottom - 12;
    };
    const fit = () => setListMax(Math.max(132, Math.min(256, roomBelow())));
    if (roomBelow() < 200) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      areaRef.current?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    }
    fit();
    window.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
    };
  }, [open]);

  const chooseArea = (area: string) => {
    onChange({ area });
    setQuery(null);
    setOpen(false);
    setHighlight(-1);
  };

  /** Leaving the field: take the area the text settles on, or clear it so the error can say so. */
  const commitQuery = () => {
    setOpen(false);
    setHighlight(-1);
    if (query === null) return;
    const settled = settleArea(query, ADDIS_NEIGHBORHOODS, areaLabel);
    if (settled) {
      setQuery(null);
      if (settled !== value.area) onChange({ area: settled });
      return;
    }
    // Keep what they typed in view beside the error; an emptied field just clears the area.
    if (!query.trim()) setQuery(null);
    if (value.area) onChange({ area: '' });
  };

  const onAreaKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        const current = matches.indexOf(value.area);
        setHighlight(current >= 0 ? current : 0);
        return;
      }
      if (!matches.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHighlight((h) => (h + step + matches.length) % matches.length);
    } else if (event.key === 'Enter') {
      if (open && highlight >= 0 && matches[highlight]) {
        event.preventDefault();
        chooseArea(matches[highlight]);
      } else if (query !== null) {
        event.preventDefault();
        commitQuery();
      }
    } else if (event.key === 'Escape') {
      if (open || query !== null) event.preventDefault();
      setOpen(false);
      setQuery(null);
      setHighlight(-1);
    }
  };

  /** A pin from the map or the device: keep the point, and fill in the nearest area. */
  const placeAt = (point: LatLng) => {
    setQuery(null);
    onChange({ latitude: point[0], longitude: point[1], method: 'map', area: areaAfterPin(value.area, point) });
  };

  const useCurrent = () => {
    if (!navigator.geolocation) {
      setGeoMessage(t('geoUnavailable'));
      return;
    }
    setGeoMessage('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setMapOpen(true);
        placeAt([position.coords.latitude, position.coords.longitude]);
        setFocusKey((k) => k + 1);
        setGeoMessage(t('locatedMessage'));
      },
      (error) => {
        setLocating(false);
        setGeoMessage(error.code === error.PERMISSION_DENIED ? t('permissionDenied') : t('geoUnavailable'));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const secondaryButton =
    'inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 disabled:cursor-wait motion-reduce:transition-none';
  const activeId = open && highlight >= 0 && matches[highlight] ? `${listId}-${highlight}` : undefined;

  return (
    <div>
      <div data-field="area">
        <label htmlFor="booking-area" className={labelClass}>
          {t('areaLabel')} <span className="text-red-700" aria-hidden="true">*</span>
        </label>
        <div className="relative">
          <input
            ref={areaRef}
            id="booking-area"
            name="neighborhood"
            value={shown}
            autoComplete="off"
            spellCheck={false}
            placeholder={t('areaPlaceholder')}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-invalid={Boolean(errors.area)}
            aria-describedby={errorId('area')}
            aria-required="true"
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
              setHighlight(0);
            }}
            onClick={() => setOpen((isOpen) => !isOpen)}
            onKeyDown={onAreaKey}
            onBlur={() => {
              commitQuery();
              // After the commit has rendered, so the check sees the settled area.
              window.setTimeout(onAreaBlur, 0);
            }}
            className={`${fieldClass} scroll-mt-24 pr-10`}
          />
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={`pointer-events-none absolute right-3 top-[1.6rem] -translate-y-1/2 text-slate-500 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          />
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={t('areaLabel')}
            style={open && listMax ? { maxHeight: listMax } : undefined}
            className={open ? 'booking-listbox absolute z-[1100] mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg' : 'hidden'}
          >
            {matches.map((area, index) => {
              const selected = area === value.area;
              return (
                <li
                  key={area}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={selected}
                  // Keep focus in the field so its blur does not close the list before the click lands.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseArea(area)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 text-[15px] text-[#102A43] ${index === highlight ? 'bg-[#D4A853]/20' : 'hover:bg-slate-50'} ${selected ? 'font-semibold' : ''}`}
                >
                  {areaLabel(area)}
                  {selected && <Check size={16} aria-hidden="true" className="shrink-0 text-[#8C6A2F]" />}
                </li>
              );
            })}
          </ul>
          {open && !matches.length && (
            <p className="absolute z-[1100] mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 shadow-lg">
              {t('noAreaMatch')}
            </p>
          )}
        </div>
        <p aria-live="polite" className="sr-only">
          {open && query !== null ? t('areaCount', { count: matches.length }) : ''}
        </p>
        <FieldError field="area" message={errors.area} />
      </div>

      <div className="mt-4" data-field="landmark">
        <label htmlFor="booking-landmark" className={labelClass}>
          {t('landmark')} <span className="font-normal text-slate-600">{t('optional')}</span>
        </label>
        <input
          id="booking-landmark"
          name="landmark"
          value={value.landmark}
          onChange={(event) => onChange({ landmark: event.target.value })}
          onBlur={onLandmarkBlur}
          placeholder={t('landmarkPlaceholder')}
          aria-invalid={Boolean(errors.landmark)}
          aria-describedby={errorId('landmark')}
          className={fieldClass}
        />
        {value.landmark.trim().length > LANDMARK_MAX - 20 && (
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {value.landmark.trim().length} / {LANDMARK_MAX}
          </p>
        )}
        <FieldError field="landmark" message={errors.landmark} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={useCurrent}
          disabled={locating}
          className={`${secondaryButton} booking-outline border-[#102A43] bg-white text-[#102A43] hover:bg-[#102A43]/5`}
        >
          {locating ? (
            <LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <LocateFixed size={17} aria-hidden="true" />
          )}
          {locating ? t('locating') : t('useMyLocation')}
        </button>
        <button
          type="button"
          aria-expanded={mapOpen}
          aria-controls="booking-map-panel"
          onClick={() => setMapOpen((isOpen) => !isOpen)}
          className={`${secondaryButton} border-transparent text-[#102A43] underline-offset-4 hover:underline`}
        >
          <MapPin size={17} aria-hidden="true" />
          {mapOpen ? t('hideMap') : pin ? t('adjustPin') : t('dropPin')}
        </button>
      </div>
      <p aria-live="polite" className={geoMessage ? 'mt-2 text-sm text-slate-700' : 'sr-only'}>
        {geoMessage}
      </p>

      {mapOpen && (
        <div id="booking-map-panel" className="mt-3">
          {/* The located message already says to drag the pin; one instruction is enough. */}
          {geoMessage !== t('locatedMessage') && <p className="mb-2 text-sm text-slate-600">{t('mapHint')}</p>}
          <PinMap
            pin={pin}
            fallbackCentre={value.area && AREA_CENTRES[value.area] ? AREA_CENTRES[value.area] : null}
            focusKey={focusKey}
            label={t('mapAria')}
            loadingLabel={t('mapLoading')}
            onPick={(point) => {
              setGeoMessage('');
              placeAt(point);
            }}
          />
        </div>
      )}
    </div>
  );
};

/** The map, mounted only while open. Click to drop the pin, drag it to adjust. */
const PinMap: React.FC<{
  pin: LatLng | null;
  fallbackCentre: LatLng | null;
  focusKey: number;
  label: string;
  loadingLabel: string;
  onPick: (point: LatLng) => void;
}> = ({ pin, fallbackCentre, focusKey, label, loadingLabel, onPick }) => {
  const [loaded, setLoaded] = useState(false);
  const reduce = reducedMotion();
  return (
    <div role="region" aria-label={label} className="meraki-location-map relative isolate h-60 overflow-hidden rounded-xl border border-slate-200 sm:h-64">
      <MapContainer
        center={pin || fallbackCentre || ADDIS}
        zoom={pin ? 16 : fallbackCentre ? 14 : 12}
        scrollWheelZoom={false}
        zoomControl={false}
        zoomAnimation={!reduce}
        fadeAnimation={!reduce}
        markerZoomAnimation={!reduce}
        className="h-full w-full"
      >
        <TileLayer
          attribution={MAP_TILE_ATTRIBUTION}
          url={MAP_TILE_URL}
          eventHandlers={{ load: () => setLoaded(true), tileload: () => setLoaded(true) }}
        />
        <ZoomControl position="topright" />
        <KeepSized />
        <PinLayer pin={pin} focusKey={focusKey} onPick={onPick} />
      </MapContainer>
      {!loaded && (
        <p
          role="status"
          className="pointer-events-none absolute left-3 top-3 z-[500] flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm"
        >
          <LoaderCircle size={14} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {loadingLabel}
        </p>
      )}
    </div>
  );
};

/**
 * Leaflet measures its container once, when it starts. If that happens before the panel has its final
 * size (opening animation, a font swap, a column reflow), tiles fill only part of the box and the rest
 * stays grey. Re-measuring on every size change keeps the tiles covering the whole map.
 */
const KeepSized: React.FC = () => {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    const frame = requestAnimationFrame(() => map.invalidateSize());
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => map.invalidateSize());
    observer?.observe(container);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [map]);
  return null;
};

const PinLayer: React.FC<{
  pin: LatLng | null;
  focusKey: number;
  onPick: (point: LatLng) => void;
}> = ({ pin, focusKey, onPick }) => {
  const map = useMapEvents({
    click: (event) => {
      const point: LatLng = [event.latlng.lat, event.latlng.lng];
      onPick(point);
      // From the city view, zoom in on the tap so the customer can place the pin on their street.
      if (map.getZoom() < 15) map.setView(point, 16, { animate: !reducedMotion() });
    },
  });
  useEffect(() => {
    if (pin && focusKey > 0) map.setView(pin, Math.max(map.getZoom(), 16), { animate: !reducedMotion() });
  }, [focusKey]);
  return pin ? (
    <Marker
      position={pin}
      icon={pinIcon}
      draggable
      autoPan
      keyboard={false}
      eventHandlers={{
        dragend: (event) => {
          const point = event.target.getLatLng();
          onPick([point.lat, point.lng]);
        },
      }}
    />
  ) : null;
};
