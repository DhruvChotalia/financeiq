import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { getAnomalyAlert, type AgentResponse } from '../api/client'
import { stripMarkdown } from '../api/stripMarkdown'

const DeltaCard = ({
  label, baseline, current, change, unit = '',
}: {
  label: string; baseline: number; current: number; change: number; unit?: string
}) => {
  const significant = Math.abs(change) > 5
  const up = change > 0
  const color = significant ? (up ? 'var(--red)' : 'var(--green)') : 'var(--text-dim)'

  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border-dim)',
      borderRadius: '10px', padding: '18px 20px',
    }}>
      <p style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '12px' }}>{label}</p>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
        <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>2019 Baseline</span>
        <span style={{ fontSize: '13px', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{unit}{baseline}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
        <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>2020 Current</span>
        <span style={{ fontSize: '14px', fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-primary)' }}>{unit}{current}</span>
      </div>
      <div style={{
        display: 'flex', alignItems: 'center', gap: '6px',
        paddingTop: '10px', borderTop: '1px solid var(--border-dim)',
      }}>
        <span style={{
          fontSize: '16px', fontWeight: 700, fontFamily: 'monospace', color,
        }}>
          {up ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
        </span>
        {significant && (
          <span style={{
            fontSize: '10px', padding: '1px 6px', borderRadius: '3px', fontWeight: 600,
            background: up ? 'var(--red-dim)' : 'var(--green-dim)',
            color, letterSpacing: '0.5px',
          }}>FLAGGED</span>
        )}
      </div>
    </div>
  )
}

export default function AnomalyAlert() {
  const [result, setResult] = useState<AgentResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setLoading(true); setError(null)
    try { setResult(await getAnomalyAlert()) }
    catch { setError('Alert generation failed. Is the backend running?') }
    finally { setLoading(false) }
  }

  const changes = result?.data?.changes as Record<string, number> | undefined
  const baseline = result?.data?.baseline as Record<string, number> | undefined
  const current  = result?.data?.current  as Record<string, number> | undefined

  const chartData = changes && baseline && current ? [
    { name: 'Fraud Rate', baseline: baseline.fraud_rate_pct, current: current.fraud_rate_pct },
    { name: 'Loss/Txn', baseline: baseline.fraud_loss_per_txn, current: current.fraud_loss_per_txn },
    { name: 'Avg Amount', baseline: baseline.avg_fraud_amt / 100, current: current.avg_fraud_amt / 100 },
  ] : []

  return (
    <div>
      {/* Action bar */}
      <div style={{
        background: 'var(--bg-card)', border: '1px solid var(--border-dim)',
        borderRadius: '10px', padding: '16px 20px', marginBottom: '20px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Compares 2019 baseline KPIs against 2020 period. Flags any metric that drifted more than 5% and recommends corrective action.
          </p>
          <p style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '4px' }}>
            Metrics: fraud rate · loss per transaction · average fraud amount
          </p>
        </div>
        <button
          onClick={run}
          disabled={loading}
          style={{
            flexShrink: 0,
            background: loading ? 'var(--accent-dim)' : 'var(--accent)',
            color: '#fff', border: 'none', borderRadius: '8px',
            padding: '10px 20px', fontSize: '13px', fontWeight: 600,
            cursor: loading ? 'default' : 'pointer',
            display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap',
          }}
        >
          {loading ? (
            <>
              <span style={{ display: 'inline-block', width: '12px', height: '12px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              Analysing...
            </>
          ) : '▶ Run Detection'}
        </button>
      </div>

      {error && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid #7f1d1d',
          borderRadius: '8px', padding: '12px 16px', marginBottom: '16px',
          color: 'var(--red)', fontSize: '13px',
        }}>{error}</div>
      )}

      {/* Delta cards */}
      {changes && baseline && current && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '16px' }}>
            <DeltaCard label="Fraud Rate" baseline={baseline.fraud_rate_pct} current={current.fraud_rate_pct} change={changes.fraud_rate_pct_change} unit="" />
            <DeltaCard label="Loss / Transaction" baseline={baseline.fraud_loss_per_txn} current={current.fraud_loss_per_txn} change={changes.fraud_loss_per_txn_change} unit="$" />
            <DeltaCard label="Avg Fraud Amount" baseline={baseline.avg_fraud_amt} current={current.avg_fraud_amt} change={changes.avg_fraud_amt_change} unit="$" />
          </div>

          {/* Bar chart comparison */}
          <div style={{
            background: 'var(--bg-card)', border: '1px solid var(--border-dim)',
            borderRadius: '10px', overflow: 'hidden', marginBottom: '16px',
          }}>
            <div style={{
              padding: '12px 16px', borderBottom: '1px solid var(--border-dim)',
              background: 'var(--bg-surface)',
              display: 'flex', justifyContent: 'space-between',
            }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>BASELINE VS CURRENT</span>
              <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                <span style={{ color: '#94a3b8' }}>■</span> 2019 &nbsp;
                <span style={{ color: 'var(--accent)' }}>■</span> 2020
              </span>
            </div>
            <div style={{ padding: '16px' }}>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={chartData} margin={{ left: 0, right: 20, top: 10, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: 'var(--text-dim)', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '12px' }}
                    labelStyle={{ color: 'var(--text-secondary)' }}
                  />
                  <Bar dataKey="baseline" fill="#94a3b8" fillOpacity={0.5} radius={[3, 3, 0, 0]} name="2019" />
                  <Bar dataKey="current"  fill="#4f8ef7" fillOpacity={0.8} radius={[3, 3, 0, 0]} name="2020" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* AI memo */}
      {result && (
        <div style={{
          background: 'var(--bg-card)', border: '1px solid var(--border-dim)',
          borderRadius: '10px', overflow: 'hidden',
        }}>
          <div style={{
            padding: '12px 16px', borderBottom: '1px solid var(--border-dim)',
            background: 'var(--bg-surface)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{
                padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 600,
                background: 'var(--accent-dim)', color: 'var(--accent)',
                border: '1px solid #1e3a6e', letterSpacing: '0.5px',
              }}>AI MEMO</span>
              <span style={{ color: 'var(--text-dim)', fontSize: '12px' }}>KPI Drift Analysis · 2019 vs 2020</span>
            </div>
            <span style={{ color: 'var(--text-dim)', fontSize: '11px', fontFamily: 'monospace' }}>{result.latency_ms}ms</span>
          </div>
          <div style={{ padding: '24px' }}>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.8, fontSize: '14px', whiteSpace: 'pre-wrap' }}>
              {stripMarkdown(result.data.alert as string)}
            </p>
          </div>
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
