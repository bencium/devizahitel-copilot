import { useEffect, useRef } from 'react';
import {
 Chart,
 LineController,
 LineElement,
 PointElement,
 LinearScale,
 CategoryScale,
 Tooltip,
 Legend,
 Filler,
 type Plugin,
} from 'chart.js';
import type { Language } from '../types';
import { getChartTimelineSeries, LEGAL_MILESTONES } from '../calculator/mnbRates';

Chart.register(
 LineController,
 LineElement,
 PointElement,
 LinearScale,
 CategoryScale,
 Tooltip,
 Legend,
 Filler
);

interface Props {
 lang: Language;
 contractDate?: string | null;
}

export function FxTimelineChart({ lang, contractDate }: Props) {
 const canvasRef = useRef<HTMLCanvasElement | null>(null);
 const chartRef = useRef<Chart | null>(null);

 useEffect(() => {
 const canvas = canvasRef.current;
 if (!canvas) return;

 const series = getChartTimelineSeries();
 const userYm = contractDate && /^\d{4}-\d{2}/.test(contractDate) ? contractDate.slice(0, 7) : null;

 const markers = [
 ...LEGAL_MILESTONES.map((m) => ({
 ym: m.date,
 label: lang === 'en' ? m.labelEn : m.labelHu,
 color: m.color,
 })),
 ...(userYm
 ? [
 {
 ym: userYm,
 label: lang === 'en' ? 'Your signing date' : 'Az Ön szerződéskötése',
 color: '#14171f',
 },
 ]
 : []),
 ];

 const milestonePlugin: Plugin<'line'> = {
 id: 'fxMilestones',
 afterDatasetsDraw(chart) {
 const { ctx, chartArea, scales } = chart;
 const xScale = scales.x;
 if (!xScale || !chartArea) return;

 ctx.save();
 markers.forEach((marker, idx) => {
 // Find nearest index in labels
 let nearestIdx = series.labels.indexOf(marker.ym);
 if (nearestIdx === -1) {
 nearestIdx = series.labels.findIndex((l) => l >= marker.ym);
 if (nearestIdx === -1) nearestIdx = series.labels.length - 1;
 }
 const x = xScale.getPixelForValue(nearestIdx);
 if (x < chartArea.left || x > chartArea.right) return;

 ctx.beginPath();
 ctx.setLineDash([4, 4]);
 ctx.strokeStyle = marker.color;
 ctx.lineWidth = marker.color === '#14171f' ? 2 : 1.25;
 ctx.moveTo(x, chartArea.top);
 ctx.lineTo(x, chartArea.bottom);
 ctx.stroke();

 ctx.setLineDash([]);
 ctx.fillStyle = marker.color;
 ctx.font = '600 10px -apple-system, BlinkMacSystemFont, sans-serif';
 const yOffset = chartArea.top + 12 + (idx % 3) * 14;
 const alignRight = x > chartArea.right - 130;
 ctx.textAlign = alignRight ? 'right' : 'left';
 ctx.fillText(marker.label, alignRight ? x - 4 : x + 4, yOffset);
 });
 ctx.restore();
 },
 };

 if (chartRef.current) {
 chartRef.current.destroy();
 }

 chartRef.current = new Chart(canvas, {
 type: 'line',
 data: {
 labels: series.labels,
 datasets: [
 {
 label: 'CHF / HUF (MNB)',
 data: series.chf,
 borderColor: '#d94326',
 backgroundColor: 'rgba(217, 67, 38, 0.08)',
 borderWidth: 2.2,
 pointRadius: 0,
 tension: 0.2,
 fill: true,
 },
 {
 label: 'EUR / HUF (MNB)',
 data: series.eur,
 borderColor: '#1a47c4',
 backgroundColor: 'rgba(26, 71, 196, 0.06)',
 borderWidth: 2,
 pointRadius: 0,
 tension: 0.2,
 fill: false,
 },
 ],
 },
 options: {
 responsive: true,
 maintainAspectRatio: false,
 interaction: { mode: 'index', intersect: false },
 plugins: {
 legend: { position: 'bottom' },
 tooltip: {
 callbacks: {
 label: (ctx) =>`${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(1)} Ft`,
 },
 },
 },
 scales: {
 x: {
 ticks: { maxTicksLimit: 12, color: '#555e70' },
 grid: { display: false },
 },
 y: {
 title: {
 display: true,
 text: 'HUF',
 color: '#555e70',
 },
 ticks: { color: '#555e70' },
 grid: { color: 'rgba(20, 23, 31, 0.07)' },
 },
 },
 },
 plugins: [milestonePlugin],
 });

 return () => {
 chartRef.current?.destroy();
 chartRef.current = null;
 };
 }, [lang, contractDate]);

 return (
 <div className="rounded-2xl bg-white p-5 shadow-sm">
 <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
 <div>
 <h3 className="text-lg font-semibold text-[#14171f]">
 {lang === 'en'
 ? 'Historical MNB FX Rates & Legal Milestones (2004–2026)'
 : 'MNB árfolyamok és jogi mérföldkövek (2004–2026)'}
 </h3>
 <p className="text-sm text-[#555e70]">
 {lang === 'en'
 ? 'Built-in offline table — zero external data requests. Includes 2015 conversion rates (Act LXXVII of 2014: 256.47 Ft/CHF, 308.97 Ft/EUR).'
 : 'Beépített offline tábla — külső adatkapcsolat nélkül. Tartalmazza a 2015-ös forintosítási árfolyamokat (2014. évi LXXVII. tv.: 256,47 Ft/CHF, 308,97 Ft/EUR).'}
 </p>
 </div>
 </div>

 <div className="relative h-80 w-full">
 <canvas ref={canvasRef} aria-label="MNB CHF/HUF and EUR/HUF historical chart"/>
 </div>

 <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
 {LEGAL_MILESTONES.map((m) => (
 <div
 key={m.date + m.labelEn}
 className="rounded-lg bg-[#faf7f2] px-3 py-2 text-xs"
 >
 <span className="font-semibold"style={{ color: m.color }}>
 {m.date}
 </span>
 <p className="mt-0.5 text-[#14171f]">{lang === 'en' ? m.labelEn : m.labelHu}</p>
 </div>
 ))}
 </div>
 </div>
 );
}
