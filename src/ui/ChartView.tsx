import {
  CHART_FAMILY_ROWS,
  chartEmbedUrl,
  chartPageUrl,
  type ChartFamily,
  type HexChartTab,
} from '../pairTrades'
import { EhexLogChart } from '../EhexLogChart'

type Props = {
  chartFamily: ChartFamily
  chartTab: string
  familyPairTabs: HexChartTab[]
  activeChart: HexChartTab
  onSelectFamily: (family: ChartFamily) => void
  onSelectChart: (id: string) => void
}

export function ChartView({
  chartFamily,
  chartTab,
  familyPairTabs,
  activeChart,
  onSelectFamily,
  onSelectChart,
}: Props) {
  return (
    <section className="view chart-view">
      <div className="chart-tab-groups">
        <div className="tab-bar chart-family-tabs" role="tablist" aria-label="Chart family">
          {CHART_FAMILY_ROWS.map((row) => (
            <button
              key={row.family}
              type="button"
              role="tab"
              aria-selected={chartFamily === row.family}
              className={chartFamily === row.family ? 'active' : ''}
              onClick={() => onSelectFamily(row.family)}
            >
              {row.label}
            </button>
          ))}
        </div>
        <div
          className={`tab-bar chart-pair-tabs chart-pair-tabs-${chartFamily}`}
          role="tablist"
          aria-label={CHART_FAMILY_ROWS.find((r) => r.family === chartFamily)?.aria}
        >
          {familyPairTabs.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={chartTab === c.id}
              className={chartTab === c.id ? 'active' : ''}
              onClick={() => onSelectChart(c.id)}
              title={`${c.blurb} · ${c.dex}${c.chain === 'ethereum' ? ' · ETH' : ' · Pulse'}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {activeChart.source === 'hexchart' ? (
        <EhexLogChart key={activeChart.id} />
      ) : (
        <iframe
          key={activeChart.id}
          className="chart-embed"
          title={`${activeChart.label} — ${activeChart.dex}`}
          src={chartEmbedUrl(activeChart)}
          loading="lazy"
          allow="clipboard-write; fullscreen"
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}
      <p className="chart-footnote">
        <span className="chart-footnote-meta">
          {activeChart.chain === 'ethereum' ? 'ETH' : 'Pulse'} · {activeChart.dex} ·{' '}
          {activeChart.blurb}
        </span>
        {' · '}
        <a href={chartPageUrl(activeChart)} target="_blank" rel="noreferrer">
          Open full chart →
        </a>
      </p>
    </section>
  )
}
