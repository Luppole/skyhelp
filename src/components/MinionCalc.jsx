import { useState } from 'react';
import { Cpu, RefreshCw } from 'lucide-react';
import PageHeader from './ui/PageHeader';
import { useFetch } from '../hooks/useFetch';
import { MINIONS, FUELS, MINION_CATEGORIES, calcMinionProfit, fuelCostPerDay } from '../data/minions';
import { fetchBazaarPrices, formatCoins } from '../utils/api';

export default function MinionCalc() {
  const [category, setCategory]   = useState('All');
  const [minionId, setMinionId]   = useState(MINIONS[0].id);
  const [wantedTier, setTier]     = useState(11);
  const [fuelId, setFuelId]       = useState('none');
  const [itemPrice, setItemPrice] = useState('');
  const { data, loading, reload } = useFetch(fetchBazaarPrices);

  const minion  = MINIONS.find(m => m.id === minionId) || MINIONS[0];
  const fuel    = FUELS.find(f => f.id === fuelId) || FUELS[0];
  const inCategory = c => (c === 'All' ? MINIONS : MINIONS.filter(m => m.category === c));
  const maxTier = minion.delays.length;
  const tier    = Math.min(wantedTier, maxTier);

  const prices    = Object.fromEntries((data?.items ?? []).map(i => [i.item_id, i.sell_price]));
  const autoPrice = prices[minion.bazaarId] || null;
  const price     = itemPrice !== '' ? Number(itemPrice) : (autoPrice ?? 0);
  const fuelCost  = fuelCostPerDay(fuel, prices);

  const tiers = minion.delays.map((delay, i) => ({
    tier: i + 1,
    delay,
    ...(price > 0 ? calcMinionProfit(minion, i + 1, fuel, price, fuelCost ?? 0) : null),
  }));
  const result    = price > 0 ? tiers[tier - 1] : null;
  const dailyGain = result && tier < maxTier ? tiers[tier].netPerDay - result.netPerDay : 0;

  function selectMinion(id) {
    setMinionId(id);
    setItemPrice('');
  }

  return (
    <div className="page">
      <PageHeader
        icon={Cpu}
        title="Minion Profit Calculator"
        description="Estimate what any minion earns with any fuel, at live bazaar prices."
        actions={
          <button className="btn-secondary btn-sm" onClick={reload} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'spin' : ''} /> Refresh Prices
          </button>
        }
      />

      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* Config panel */}
        <div className="card" style={{ minWidth: 300, flex: '0 0 300px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card__title">Configuration</div>

          <div className="field">
            <label>Category</label>
            <div className="tab-pills" style={{ marginBottom: 0 }}>
              {MINION_CATEGORIES.map(c => (
                <button key={c}
                  className={`tab-pill ${category === c ? 'tab-pill--active' : ''}`}
                  onClick={() => { setCategory(c); selectMinion(inCategory(c)[0].id); }}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Minion Type</label>
            <select value={minionId} onChange={e => selectMinion(e.target.value)}>
              {inCategory(category).map(m => (
                <option key={m.id} value={m.id}>{m.emoji} {m.name}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Tier — T{tier}</label>
            <input type="range" min={1} max={maxTier} value={tier}
              onChange={e => setTier(+e.target.value)} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-dim)' }}>
              <span>T1</span><span>T{maxTier}</span>
            </div>
          </div>

          <div className="field">
            <label>Fuel Type</label>
            <select value={fuelId} onChange={e => setFuelId(e.target.value)}>
              {FUELS.map(f => (
                <option key={f.id} value={f.id}>
                  {f.label}{f.speed > 0 && ` (+${Math.round(f.speed * 100)}% speed)`}{f.output > 1 && ` (${f.output}× items)`}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>
              Item Price (coins/ea)
              {autoPrice && itemPrice === '' && (
                <span className="tag tag-blue" style={{ marginLeft: 6, fontSize: 10 }}>Live: {formatCoins(autoPrice)}</span>
              )}
            </label>
            <input type="number" value={itemPrice}
              onChange={e => setItemPrice(e.target.value)}
              placeholder={autoPrice ? `Auto: ${autoPrice.toFixed(1)}` : 'Enter price…'} />
          </div>

          {result && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <StatLine label="Actions/hour"   value={result.actionsPerHour.toLocaleString()} />
              <StatLine label="Items/hour"     value={result.itemsPerHour.toLocaleString()} />
              <StatLine label="Delay/action"   value={`${result.effectiveDelay}s`} />
              <StatLine label="Fuel cost/day"  value={fuelCost == null ? 'Price unknown' : fuelCost > 0 ? `−${formatCoins(fuelCost)}` : 'None'} color={fuelCost === 0 ? 'var(--green)' : 'var(--red)'} />
              <div style={{ borderTop: '1px solid var(--border)', marginTop: 4, paddingTop: 8 }}>
                <StatLine label="Coins/hour"   value={formatCoins(result.coinsPerHour)} color="var(--gold)" bold />
                <StatLine label="Coins/day"    value={formatCoins(result.coinsPerDay)} color="var(--gold)" bold />
                <StatLine label="Net/day (fuel deducted)" value={formatCoins(result.netPerDay)} color={result.netPerDay > 0 ? 'var(--green)' : 'var(--red)'} bold />
              </div>
            </div>
          )}
        </div>

        {/* Right side */}
        <div style={{ flex: 1, minWidth: 280, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Upgrade ROI */}
          {dailyGain > 0 && (
            <div className="card card--glow-gold">
              <div className="card__title">Upgrade to T{tier + 1}</div>
              <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                <div>
                  <div className="text-muted" style={{ fontSize: 12 }}>Daily gain</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--green)' }}>+{formatCoins(dailyGain)}</div>
                </div>
                <div>
                  <div className="text-muted" style={{ fontSize: 12 }}>Monthly gain</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--gold)' }}>{formatCoins(dailyGain * 30)}</div>
                </div>
              </div>
            </div>
          )}

          {/* Tier comparison table */}
          {price > 0 && (
            <div className="card">
              <div className="card__title">All Tiers — {minion.name}</div>
              <div className="table-wrap" style={{ border: 'none' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Tier</th>
                      <th>Delay</th>
                      <th>Items/hr</th>
                      <th>Coins/hr</th>
                      <th>Net/day</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tiers.map(row => (
                      <tr key={row.tier} style={{ opacity: row.tier === tier ? 1 : 0.65 }}>
                        <td>
                          <span className={row.tier === tier ? 'tag tag-gold' : 'text-muted'}>
                            T{row.tier}
                          </span>
                        </td>
                        <td className="text-muted">{row.delay}s</td>
                        <td>{row.itemsPerHour?.toLocaleString() ?? '—'}</td>
                        <td style={{ color: 'var(--gold)', fontWeight: row.tier === tier ? 700 : 400 }}>
                          {row.coinsPerHour ? formatCoins(row.coinsPerHour) : '—'}
                        </td>
                        <td style={{ color: row.netPerDay > 0 ? 'var(--green)' : 'var(--red)', fontWeight: row.tier === tier ? 700 : 400 }}>
                          {row.netPerDay ? formatCoins(row.netPerDay) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatLine({ label, value, color, bold }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 2 }}>
      <span className="text-muted">{label}</span>
      <span style={{ color: color || 'var(--text)', fontWeight: bold ? 700 : 400 }}>{value}</span>
    </div>
  );
}
