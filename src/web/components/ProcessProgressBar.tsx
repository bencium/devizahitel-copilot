import { Pause, Play, XCircle } from 'lucide-react';
import type { Language } from '../types';

interface Props {
  lang: Language;
  title: string;
  detail?: string;
  percent: number;
  canControl?: boolean;
  isPaused?: boolean;
  onTogglePause?: () => void;
  onCancel?: () => void;
  testId?: string;
}

/**
 * Shared borderless progress indicator that ALWAYS discloses both completed % and outstanding (remaining) %
 * across model download, digital PDF / local OCR, and local AI analysis.
 */
export function ProcessProgressBar({
  lang,
  title,
  detail,
  percent,
  canControl = false,
  isPaused = false,
  onTogglePause,
  onCancel,
  testId = 'process-progress-bar',
}: Props) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const remaining = 100 - clamped;

  return (
    <div
      className="rounded-2xl bg-[#edf3ff] p-4 shadow-[0_2px_14px_rgba(26,71,196,0.08)] space-y-2.5"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      data-testid={testId}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#14171f]">{title}</p>
          {detail && <p className="text-xs text-[#555e70] truncate">{detail}</p>}
        </div>
        <div className="flex items-center gap-3 text-xs font-bold shrink-0">
          <span className="rounded-full bg-white px-2.5 py-1 text-[#1a47c4]">
            {lang === 'en' ? `Done: ${clamped}%` : `Kész: ${clamped}%`}
          </span>
          <span className="rounded-full bg-[#faf7f2] px-2.5 py-1 text-[#555e70]">
            {lang === 'en' ? `Remaining: ${remaining}%` : `Hátralévő: ${remaining}%`}
          </span>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white">
        <div
          className="h-full rounded-full bg-[#1a47c4] transition-all duration-200"
          style={{ width: `${clamped}%` }}
        />
      </div>

      {canControl && (
        <div className="flex flex-wrap gap-2 pt-1">
          {onTogglePause && (
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-[#14171f] shadow-xs"
            >
              {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {isPaused
                ? lang === 'en'
                  ? 'Resume'
                  : 'Folytatás'
                : lang === 'en'
                  ? 'Pause'
                  : 'Szünet'}
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800"
            >
              <XCircle className="h-3.5 w-3.5" />
              {lang === 'en' ? 'Cancel' : 'Megszakítás'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
