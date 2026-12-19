import { useState } from 'react'
import FraudBrief from './components/FraudBrief'
import TransactionExplainer from './components/TransactionExplainer'
import AnomalyAlert from './components/AnomalyAlert'

type Tab = 'brief' | 'explainer' | 'anomaly'

const nav = [
  {
    id: 'brief' as Tab,
    label: 'Weekly Brief',
    sub: 'Executive summary',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>
      </svg>
    ),
  },
  {
    id: 'explainer' as Tab,
    label: 'Transaction Explainer',
    sub: 'SHAP-based reasoning',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/><path d="M11 8v3l2 2"/>
      </svg>
    ),
  },
  {
    id: 'anomaly' as Tab,
    label: 'Anomaly Detection',
    sub: 'KPI drift monitoring',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    ),
  },
]

export default function App() {
  const [active, setActive] = useState<Tab>('brief')

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-base)' }}>

      {/* Sidebar */}
      <aside style={{
        width: '240px',
        minWidth: '240px',
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border-dim)',
        display: 'flex',
        flexDirection: 'column',
        padding: '0',
      }}>
        {/* Logo */}
        <div style={{
          padding: '20px 20px 16px',
          borderBottom: '1px solid var(--border-dim)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <div style={{
              width: '28px', height: '28px',
              background: 'linear-gradient(135deg, #3b6fd4, #4f8ef7)',
              borderRadius: '7px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '14px',
            }}>⬡</div>
            <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.3px' }}>
              FinanceIQ
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', paddingLeft: '38px' }}>
            <span style={{
              width: '6px', height: '6px', borderRadius: '50%',
              background: 'var(--green)',
              boxShadow: '0 0 6px var(--green)',
            }}/>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', letterSpacing: '0.5px' }}>
              LIVE · Claude API
            </span>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ padding: '12px 10px', flex: 1 }}>
          <p style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-dim)', letterSpacing: '1px', padding: '0 10px 8px', textTransform: 'uppercase' }}>
            AI Agents
          </p>
          {nav.map(item => (
            <button
              key={item.id}
              onClick={() => setActive(item.id)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 10px',
                borderRadius: '8px',
                border: 'none',
                background: active === item.id ? 'var(--accent-dim)' : 'transparent',
                color: active === item.id ? 'var(--accent)' : 'var(--text-secondary)',
                cursor: 'pointer',
                textAlign: 'left',
                marginBottom: '2px',
                transition: 'all 0.15s',
              }}
              onMouseEnter={e => { if (active !== item.id) (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-hover)' }}
              onMouseLeave={e => { if (active !== item.id) (e.currentTarget as HTMLButtonElement).style.background = 'transparent' }}
            >
              <span style={{ opacity: active === item.id ? 1 : 0.6 }}>{item.icon}</span>
              <div>
                <div style={{ fontSize: '13px', fontWeight: active === item.id ? 600 : 400 }}>{item.label}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '1px' }}>{item.sub}</div>
              </div>
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div style={{
          padding: '14px 20px',
          borderTop: '1px solid var(--border-dim)',
          fontSize: '11px',
          color: 'var(--text-dim)',
        }}>
          <div style={{ marginBottom: '2px' }}>1.85M transactions · GBT AUC 0.9952</div>
          <div>Powered by Claude Haiku</div>
        </div>
      </aside>

      {/* Main */}
      <main style={{ flex: 1, overflow: 'auto', padding: '28px 32px', maxWidth: '1000px' }}>
        {/* Page header */}
        <div style={{ marginBottom: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Fraud Intelligence</span>
            <span style={{ color: 'var(--border)', fontSize: '11px' }}>/</span>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
              {nav.find(n => n.id === active)?.label}
            </span>
          </div>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.4px' }}>
            {nav.find(n => n.id === active)?.label}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '4px' }}>
            {nav.find(n => n.id === active)?.sub}
          </p>
        </div>

        {active === 'brief'     && <FraudBrief />}
        {active === 'explainer' && <TransactionExplainer />}
        {active === 'anomaly'   && <AnomalyAlert />}
      </main>
    </div>
  )
}
