import { useState } from 'react'
import { generateBrief, type AgentResponse } from '../api/client'
import { stripMarkdown } from '../api/stripMarkdown'

const StatCard = ({ label, value, sub, accent = false }: { label: string; value: string; sub?: string; accent?: boolean }) => (
  <div style={{
    background: 'var(--bg-card)',
    border: '1px solid var(--border-dim)',
    borderRadius: '10px',
    padding: '18px 20px',
  }}>
    <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '8px' }}>{label}</p>
    <p style={{ fontSize: '22px', fontWeight: 700, color: accent ? 'var(--red)' : 'var(--text-primary)', fontFamily: 'JetBrains Mono, monospace', letterSpacing: '-0.5px' }}>{value}</p>
    {sub && <p style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '4px' }}>{sub}</p>}
  </div>
)

const EvalBadge = ({ passed, score, flags }: { passed: boolean; score: number; flags: string[] }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
    <span style={{
      padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600,
      background: passed ? 'var(--green-dim)' : 'var(--red-dim)',
      color: passed ? 'var(--green)' : 'var(--red)',
      border: `1px solid ${passed ? '#166534' : '#7f1d1d'}`,
    }}>
      {passed ? '✓ Eval passed' : '⚠ Eval flagged'} · {score}
    </span>
    {flags.length > 0 && (
      <span style={{ fontSize: '11px', color: 'var(--amber)' }}>{flags.join(', ')}</span>
    )}
  </div>
)

export default function FraudBrief() {
  const [result, setResult] = useState<AgentResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setLoading(true)
    setError(null)
    try {
      setResult(await generateBrief())
    } catch {
      setError('Failed to reach backend. Is the API server running on port 8000?')
    } finally {
      setLoading(false)
    }
  }

  const kpis = result?.data?.kpis as Record<string, number> | undefined

  return (
    <div>
      {/* Description bar */}
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-dim)',
        borderRadius: '10px',
        padding: '16px 20px',
        marginBottom: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '16px',
      }}>
        <div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Reads portfolio KPIs, model performance metrics, and SHAP feature importances.
            Generates a 3-paragraph executive summary for the Head of Fraud Risk Management.
          </p>
          <p style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '4px' }}>
            Model: claude-haiku · 1.85M transactions · GBT AUC-ROC 0.9952
          </p>
        </div>
        <button
          onClick={run}
          disabled={loading}
          style={{
            flexShrink: 0,
            background: loading ? 'var(--accent-dim)' : 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            padding: '10px 20px',
            fontSize: '13px',
            fontWeight: 600,
            cursor: loading ? 'default' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            whiteSpace: 'nowrap',
          }}
        >
          {loading ? (
            <>
              <span style={{ display: 'inline-block', width: '12px', height: '12px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              Generating...
            </>
          ) : (
            <>▶ Generate Brief</>
          )}
        </button>
      </div>

      {error && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid #7f1d1d',
          borderRadius: '8px', padding: '12px 16px', marginBottom: '16px',
          color: 'var(--red)', fontSize: '13px',
        }}>{error}</div>
      )}

      {/* KPI stat cards */}
      {kpis && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '20px' }}>
          <StatCard label="Total Transactions" value={kpis.total_transactions?.toLocaleString()} sub="2019 – 2020" />
          <StatCard label="Fraud Cases" value={kpis.total_fraud_count?.toLocaleString()} accent />
          <StatCard label="Fraud Rate" value={`${kpis.fraud_rate_pct}%`} accent sub="of all transactions" />
          <StatCard label="Total Losses" value={`$${(kpis.total_losses_usd / 1e6).toFixed(2)}M`} accent sub="USD" />
        </div>
      )}

      {/* AI Brief output */}
      {result && (
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-dim)',
          borderRadius: '10px',
          overflow: 'hidden',
        }}>
          {/* Brief header */}
          <div style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-dim)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'var(--bg-surface)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{
                padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 600,
                background: 'var(--accent-dim)', color: 'var(--accent)',
                border: '1px solid #1e3a6e', letterSpacing: '0.5px',
              }}>AI GENERATED</span>
              <span style={{ color: 'var(--text-dim)', fontSize: '12px' }}>Weekly Fraud Risk Brief</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <EvalBadge passed={result.eval.passed} score={result.eval.score} flags={result.eval.flags} />
              <span style={{ color: 'var(--text-dim)', fontSize: '11px', fontFamily: 'monospace' }}>{result.latency_ms}ms</span>
            </div>
          </div>
          {/* Brief body */}
          <div style={{ padding: '24px' }}>
            <p style={{
              color: 'var(--text-secondary)',
              lineHeight: 1.8,
              fontSize: '14px',
              whiteSpace: 'pre-wrap',
            }}>
              {stripMarkdown(result.data.brief as string)}
            </p>
          </div>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
