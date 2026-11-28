import React, { useMemo, useState } from 'react';
import { LocateFixed, Maximize2, Minus, Navigation, Plus, X } from 'lucide-react';
import { CAMAU_LANDMARKS } from '../shared/landmarks';
import type { Coordinates, DriverProfile, Landmark, Trip } from '../shared/types';
import { Badge } from './ui';

interface CaMauMapProps {
  drivers: DriverProfile[];
  pickup?: Landmark | null;
  dropoff?: Landmark | null;
  activeTrip?: Trip | null;
  searchingTrips?: Trip[];
  focusCoords?: Coordinates | null;
  onSelectLandmark?: (landmark: Landmark) => void;
  onSelectMapPoint?: (coords: Coordinates) => void;
  onExpand?: () => void;
  heightClass?: string;
  showAllLandmarks?: boolean;
  compactLabels?: boolean;
}

const CM_BOUNDS = {
  minLat: 9.166,
  maxLat: 9.188,
  minLng: 105.138,
  maxLng: 105.184,
};

const BL_BOUNDS = {
  minLat: 9.210,
  maxLat: 9.225,
  minLng: 105.232,
  maxLng: 105.252,
};

function project(coords: Coordinates): { x: number; y: number } {
  if (coords.lng > 105.195) {
    const nx = (coords.lng - BL_BOUNDS.minLng) / (BL_BOUNDS.maxLng - BL_BOUNDS.minLng);
    const ny = (coords.lat - BL_BOUNDS.minLat) / (BL_BOUNDS.maxLat - BL_BOUNDS.minLat);
    return {
      x: Math.max(74, Math.min(93, 76 + nx * 16)),
      y: Math.max(15, Math.min(37, 35 - ny * 18)),
    };
  }
  const nx = (coords.lng - CM_BOUNDS.minLng) / (CM_BOUNDS.maxLng - CM_BOUNDS.minLng);
  const ny = (coords.lat - CM_BOUNDS.minLat) / (CM_BOUNDS.maxLat - CM_BOUNDS.minLat);
  return {
    x: Math.max(8, Math.min(72, 10 + nx * 60)),
    y: Math.max(18, Math.min(90, 88 - ny * 68)),
  };
}

function unproject(xPct: number, yPct: number): Coordinates {
  if (xPct > 73 && yPct < 42) {
    const nx = (xPct - 76) / 16;
    const ny = (35 - yPct) / 18;
    return {
      lat: Number((BL_BOUNDS.minLat + ny * (BL_BOUNDS.maxLat - BL_BOUNDS.minLat)).toFixed(5)),
      lng: Number((BL_BOUNDS.minLng + nx * (BL_BOUNDS.maxLng - BL_BOUNDS.minLng)).toFixed(5)),
    };
  }
  const nx = (xPct - 10) / 60;
  const ny = (88 - yPct) / 68;
  return {
    lat: Number((CM_BOUNDS.minLat + ny * (CM_BOUNDS.maxLat - CM_BOUNDS.minLat)).toFixed(5)),
    lng: Number((CM_BOUNDS.minLng + nx * (CM_BOUNDS.maxLng - CM_BOUNDS.minLng)).toFixed(5)),
  };
}

const SHORT_MAP_LABELS: Record<string, string> = {
  'lm-ubnd-cm': 'UBND Cà Mau',
  'lm-san-bay': 'Sân bay Cà Mau',
  'lm-ben-xe': 'Bến xe Cà Mau',
  'lm-bv-sannhi': 'BV Sản Nhi',
  'lm-tuong-dai': 'Tượng đài CM',
  'lm-vincom': 'Vincom CM',
  'lm-bv-dakhoa': 'BV Đa khoa',
  'lm-cho-dem': 'Chợ đêm P2',
  'lm-ben-tau-datmui': 'Bến tàu Đất Mũi',
  'lm-quang-truong-bl': 'Quảng trường BL',
  'lm-nha-ct-bl': 'Nhà Công tử BL',
  'lm-ben-xe-bl': 'Bến xe BL',
};

// Well-spaced anchor landmarks shown at default zoom so zero labels ever collide
const PRIMARY_ANCHOR_IDS = new Set([
  'lm-ubnd-cm',
  'lm-san-bay',
  'lm-ben-xe',
  'lm-quang-truong-bl',
]);

const LABEL_OFFSETS: Record<string, string> = {
  'lm-ubnd-cm': '-translate-x-1/2 translate-y-2.5',
  'lm-tuong-dai': '-translate-x-1/2 -translate-y-7',
  'lm-cho-dem': '-translate-x-full -translate-y-6',
  'lm-vincom': '-translate-x-full translate-y-2',
  'lm-bv-sannhi': 'translate-x-2 -translate-y-6',
  'lm-bv-dakhoa': '-translate-x-1/2 -translate-y-7',
  'lm-ben-xe': '-translate-x-1/2 translate-y-2.5',
  'lm-san-bay': '-translate-x-1/2 translate-y-2.5',
  'lm-ben-tau-datmui': '-translate-x-1/4 translate-y-2.5',
  'lm-quang-truong-bl': '-translate-x-full translate-y-2',
  'lm-nha-ct-bl': '-translate-x-1/2 translate-y-2.5',
  'lm-ben-xe-bl': '-translate-x-full -translate-y-7',
};

export const CaMauMap: React.FC<CaMauMapProps> = ({
  drivers,
  pickup,
  dropoff,
  activeTrip,
  searchingTrips = [],
  onSelectLandmark,
  onSelectMapPoint,
  onExpand,
  heightClass = 'h-[240px]',
  showAllLandmarks = true,
  compactLabels = true,
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [tappedLandmarkId, setTappedLandmarkId] = useState<string | null>(null);

  const effectivePickup = activeTrip?.pickup ?? pickup ?? null;
  const effectiveDropoff = activeTrip?.dropoff ?? dropoff ?? null;

  const pickupPos = useMemo(
    () => (effectivePickup ? project(effectivePickup.coords) : null),
    [effectivePickup]
  );
  const dropoffPos = useMemo(
    () => (effectiveDropoff ? project(effectiveDropoff.coords) : null),
    [effectiveDropoff]
  );

  const activeDriverPos = useMemo(() => {
    if (!activeTrip?.driverId) return null;
    const drv = drivers.find((d) => d.id === activeTrip.driverId);
    return drv ? project(drv.location) : null;
  }, [activeTrip, drivers]);

  const visibleDrivers = drivers.filter(
    (d) => d.verificationStatus === 'APPROVED' && d.shiftStatus !== 'OFFLINE'
  );

  const selectedDriver = useMemo(
    () => visibleDrivers.find((d) => d.id === selectedDriverId) ?? null,
    [visibleDrivers, selectedDriverId]
  );

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    setSelectedDriverId(null);
    setTappedLandmarkId(null);
    if (onExpand) {
      onExpand();
      return;
    }
    if (!onSelectMapPoint) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    onSelectMapPoint(unproject(xPct, yPct));
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const showDenseLabels = !compactLabels || zoom >= 1.25;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-100 bg-[#EDF3F0] shadow-xs select-none dark:border-slate-800/80 dark:bg-[#0f1c24] ${heightClass}`}
      data-testid="camau-map"
    >
      {/* Interactive Pan/Zoom Container */}
      <div
        className="relative h-full w-full transition-transform duration-300 ease-out"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        <svg
          viewBox="0 0 1000 640"
          preserveAspectRatio="none"
          onClick={handleSvgClick}
          className={`h-full w-full ${onExpand ? 'cursor-pointer' : 'cursor-crosshair'}`}
          aria-label="Bản đồ khu vực Cà Mau và Bạc Liêu"
        >
          {/* Base Urban & Delta Land */}
          <rect x="0" y="0" width="1000" height="640" className="fill-[#EFF4F1] dark:fill-[#111e29]" />

          {/* Urban City Zones */}
          <rect x="45" y="105" width="635" height="475" rx="22" className="fill-[#E5ECE8] dark:fill-[#162635]" />
          <rect x="735" y="70" width="235" height="190" rx="18" className="fill-[#E5ECE8] dark:fill-[#162635]" />

          {/* Green Parks */}
          <rect x="240" y="290" width="84" height="58" rx="12" className="fill-[#CBE6D6] dark:fill-[#143d32]" />
          <rect x="815" y="130" width="65" height="42" rx="10" className="fill-[#CBE6D6] dark:fill-[#143d32]" />

          {/* Rivers */}
          <path
            d="M -20 575 C 150 545, 310 510, 480 490 C 650 470, 790 420, 1020 365"
            fill="none"
            className="stroke-[#C7E2F2] dark:stroke-[#1b3a4f]"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <path
            d="M 215 -20 C 235 160, 260 320, 248 510 C 238 575, 220 620, 200 660"
            fill="none"
            className="stroke-[#CEE6F4] dark:stroke-[#1b3a4f]"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Major Boulevards & National Highway 1A */}
          <g className="stroke-white dark:stroke-[#26384d]" strokeLinecap="round" fill="none">
            <path d="M 60 470 L 320 425 L 620 405 L 755 245 L 915 125" strokeWidth="11" />
            <path d="M 80 350 L 650 350" strokeWidth="8" />
            <path d="M 150 180 L 490 520" strokeWidth="7" />
            <path d="M 110 280 L 470 280" strokeWidth="6" />
            <path d="M 210 170 L 580 170" strokeWidth="6" />
          </g>

          <g stroke="#CBD5E1" strokeWidth="1.2" strokeDasharray="6 6" fill="none" className="dark:opacity-30">
            <path d="M 60 470 L 320 425 L 620 405 L 755 245 L 915 125" />
            <path d="M 80 350 L 650 350" />
          </g>

          {/* Subtle Regional Labels */}
          <text x="68" y="608" fill="#64748B" fontSize="13" fontWeight="600">
            TP. Cà Mau
          </text>
          <text x="752" y="92" fill="#64748B" fontSize="12" fontWeight="600">
            Bạc Liêu
          </text>
          {showDenseLabels && (
            <>
              <text x="530" y="520" fill="#5B89A6" fontSize="12" fontWeight="500" transform="rotate(-7 530 520)">
                Sông Gành Hào
              </text>
              <text x="615" y="335" fill="#64748B" fontSize="12" fontWeight="500" transform="rotate(-48 615 335)">
                Quốc lộ 1A
              </text>
            </>
          )}

          {/* Active Route Polyline */}
          {pickupPos && dropoffPos && (
            <line
              x1={pickupPos.x * 10}
              y1={pickupPos.y * 6.4}
              x2={dropoffPos.x * 10}
              y2={dropoffPos.y * 6.4}
              stroke="#008264"
              strokeWidth="4"
              strokeDasharray="10 6"
              strokeLinecap="round"
            />
          )}

          {/* Driver-to-Pickup Approach Line */}
          {activeDriverPos && pickupPos && activeTrip?.status === 'ACCEPTED' && (
            <line
              x1={activeDriverPos.x * 10}
              y1={activeDriverPos.y * 6.4}
              x2={pickupPos.x * 10}
              y2={pickupPos.y * 6.4}
              stroke="#0EA5E9"
              strokeWidth="3.5"
              strokeDasharray="6 5"
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* Radar Scanning Pulse during SEARCHING */}
        {activeTrip?.status === 'SEARCHING' && pickupPos && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${pickupPos.x}%`, top: `${pickupPos.y}%` }}
          >
            <div className="h-36 w-36 rounded-full border-2 border-emerald-500/40 bg-emerald-500/10 animate-radar" />
            <div className="absolute inset-0 h-36 w-36 rounded-full border border-emerald-500/30 bg-emerald-500/5 animate-radar-delayed" />
          </div>
        )}

        {searchingTrips.map((st) => {
          const p = project(st.pickup.coords);
          return (
            <div
              key={st.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            >
              <div className="h-24 w-24 rounded-full border-2 border-amber-500/50 bg-amber-400/15 animate-radar" />
            </div>
          );
        })}

        {/* Clickable Landmarks (Zero Overlapping Labels) */}
        {showAllLandmarks &&
          CAMAU_LANDMARKS.map((lm) => {
            const pos = project(lm.coords);
            const isPickup = effectivePickup?.id === lm.id;
            const isDropoff = effectiveDropoff?.id === lm.id;
            const isTapped = tappedLandmarkId === lm.id;
            const showLabel =
              isPickup ||
              isDropoff ||
              isTapped ||
              (showDenseLabels ? true : PRIMARY_ANCHOR_IDS.has(lm.id));
            const shortLabel = SHORT_MAP_LABELS[lm.id] || lm.name;
            const offsetClass = LABEL_OFFSETS[lm.id] || '-translate-x-1/2 translate-y-2.5';
            return (
              <div
                key={lm.id}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${
                  isPickup || isDropoff || isTapped ? 'z-20' : 'z-10'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedDriverId(null);
                    if (onSelectLandmark) {
                      onSelectLandmark(lm);
                    } else {
                      setTappedLandmarkId((prev) => (prev === lm.id ? null : lm.id));
                    }
                  }}
                  aria-label={`Địa điểm ${lm.name}`}
                  className={`pointer-events-auto group relative flex items-center justify-center rounded-full border-2 transition-transform hover:scale-125 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                    isPickup
                      ? 'h-4 w-4 border-white bg-emerald-700 shadow-md'
                      : isDropoff
                      ? 'h-4 w-4 border-white bg-rose-600 shadow-md'
                      : 'h-3 w-3 border-white bg-slate-500/90 hover:bg-emerald-700 shadow-xs'
                  }`}
                >
                  {showLabel && (
                    <span
                      className={`pointer-events-none absolute left-1/2 top-1/2 rounded-md px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap shadow-xs ${offsetClass} ${
                        isPickup
                          ? 'bg-emerald-700 text-white'
                          : isDropoff
                          ? 'bg-rose-600 text-white'
                          : 'bg-white/95 text-slate-700 border border-slate-200/80 dark:bg-slate-900/95 dark:text-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  )}
                </button>
              </div>
            );
          })}

        {/* Custom Pickup / Dropoff Pins */}
        {effectivePickup && pickupPos && !CAMAU_LANDMARKS.some((l) => l.id === effectivePickup.id) && (
          <div
            style={{ left: `${pickupPos.x}%`, top: `${pickupPos.y}%` }}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-md bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white shadow-md"
          >
            Đón: {effectivePickup.name}
          </div>
        )}

        {effectiveDropoff && dropoffPos && !CAMAU_LANDMARKS.some((l) => l.id === effectiveDropoff.id) && (
          <div
            style={{ left: `${dropoffPos.x}%`, top: `${dropoffPos.y}%` }}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white shadow-md"
          >
            Đến: {effectiveDropoff.name}
          </div>
        )}

        {/* Clean Vehicle Directional Markers (No floating yellow plate badges; tap to inspect) */}
        {visibleDrivers.map((drv) => {
          const pos = project(drv.location);
          const isOnTrip = drv.shiftStatus === 'ON_TRIP';
          const isMatched = activeTrip?.driverId === drv.id;
          const isSelected = selectedDriverId === drv.id;
          return (
            <button
              key={drv.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setTappedLandmarkId(null);
                setSelectedDriverId((prev) => (prev === drv.id ? null : drv.id));
              }}
              aria-label={`Xe ${drv.vehicleModel} ${drv.plateNumber}`}
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ease-out focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                isMatched || isSelected ? 'z-35 scale-115' : 'z-30 hover:scale-110'
              }`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full border-2 shadow-sm ${
                  isMatched
                    ? 'border-white bg-emerald-700 text-white'
                    : isOnTrip
                    ? 'border-white bg-amber-500 text-white'
                    : isSelected
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/40'
                    : 'border-emerald-700 bg-white text-emerald-700 dark:bg-slate-900 dark:text-emerald-400'
                }`}
              >
                <Navigation
                  className="h-3.5 w-3.5"
                  style={{ transform: `rotate(${drv.headingDeg}deg)` }}
                />
              </span>
            </button>
          );
        })}
      </div>

      {/* Top-Left Compact Vehicle Readiness Status Chip */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-xs border border-slate-100 whitespace-nowrap dark:bg-slate-900/90 dark:text-slate-200 dark:border-slate-700">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        <span className="tabular-nums">
          {visibleDrivers.filter((d) => d.shiftStatus === 'ONLINE').length} xe sẵn sàng
        </span>
        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
          ·
        </span>
        <span className="tabular-nums text-slate-500 dark:text-slate-400">
          {visibleDrivers.filter((d) => d.shiftStatus === 'ON_TRIP').length} xe có khách
        </span>
      </div>

      {/* Optional Top-Right Expand Button */}
      {onExpand && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label="Mở bản đồ toàn màn hình"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white/95 text-slate-700 shadow-xs hover:bg-white dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      )}

      {/* Tapped Vehicle Floating Info Card */}
      {selectedDriver && (
        <div
          onClick={(e) => e.stopPropagation()}
          data-testid="map-vehicle-info-card"
          className="absolute bottom-3 left-3 z-30 max-w-[235px] rounded-2xl border border-slate-200/80 bg-white/95 p-2.5 shadow-md backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Badge tone="plate">{selectedDriver.plateNumber}</Badge>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {selectedDriver.seats === 2 ? 'Xe máy' : `${selectedDriver.seats} chỗ`}
                </span>
              </div>
              <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white truncate">
                {selectedDriver.vehicleModel}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {selectedDriver.htxName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDriverId(null)}
              aria-label="Đóng thông tin xe"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom-Right Single-Column Map Controls (12px from edge) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-3 right-3 z-20 flex flex-col divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 bg-white/95 shadow-sm dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-900/95"
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.25).toFixed(2))))}
          aria-label="Phóng to bản đồ"
          className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.25).toFixed(2))))}
          aria-label="Thu nhỏ bản đồ"
          className="flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={resetView}
          aria-label="Về trung tâm Cà Mau"
          className="flex h-9 w-9 items-center justify-center text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-slate-800"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
