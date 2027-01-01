import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Hammer, Link2, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import PageHeader from './ui/PageHeader';
import DataAge from './ui/DataAge';
import { useFetch } from '../hooks/useFetch';
import { useRemoteSync } from '../hooks/useRemoteSync';
import { useSupabaseUser } from '../hooks/useSupabaseUser';
import { fetchBazaarPrices, formatCoins } from '../utils/api';
import { clampQty, findItem, listFromText, listToText, mergeList, nameOf, parseList, planShopping } from '../utils/shopping';

const STORAGE_KEY = 'sb-shopping-list';
const EMPTY = { list: [], got: {}, how: 'instant', craft: true };

function load() {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') }; }
  catch { return EMPTY; }
}

export default function ShoppingList() {
  const [saved, setSaved] = useState(load);
  const [params, setParams] = useSearchParams();
  const { user } = useSupabaseUser();
  const { data, loading, error, lastFetchedAt } = useFetch(fetchBazaarPrices, [], { refreshInterval: 90_000 });

  const applyRemote = useCallback(remote => { if (Array.isArray(remote?.list)) setSaved({ ...EMPTY, ...remote }); }, []);
  useRemoteSync(user?.id, 'shopping_list', saved, applyRemote);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); }, [saved]);

  const items = useMemo(() => new Map((data?.items ?? []).map(item => [item.item_id, item])), [data]);
  const plan = useMemo(() => planShopping(saved.list, items, saved), [saved, items]);

  const change = next => setSaved(prev => ({ ...prev, ...next }));
  const add = entries => setSaved(prev => ({ ...prev, list: mergeList(prev.list, entries) }));
  const ready = items.size > 0;

  const shared = listFromText(params.get('list'));
  const closeShared = () => setParams({}, { replace: true });

  return (
    <div className="page">
      <PageHeader
        icon={ShoppingCart}
        title="Shopping List"
        description="Write down what you need. SkyHelper finds out what to buy and what to craft."
        actions={<DataAge lastFetchedAt={lastFetchedAt} />}
      />

      {error && !ready && <div className="error-box">The bazaar prices did not load: {error}</div>}
      {loading && !ready && <div className="spinner" />}

      {ready && shared.length > 0 && (
        <div className="info-box shopping__shared" role="status">
          <span>
            This link has a list with {shared.length} {shared.length === 1 ? 'item' : 'items'}:{' '}
            {shared.slice(0, 4).map(({ id, qty }) => `${qty.toLocaleString()} ${nameOf(id, items)}`).join(', ')}
            {shared.length > 4 && ' and more'}.
          </span>
          <button className="btn-primary btn-sm" onClick={() => { add(shared); closeShared(); }}>Add to my list</button>
          <button className="btn-secondary btn-sm" onClick={closeShared}>Ignore</button>
        </div>
      )}

      {ready && (
        <div className="shopping">
          <div className="shopping__side">
            <AddItems items={items} onAdd={add} />
            <Needed plan={plan} items={items} list={saved.list} onList={list => change({ list })} onClear={() => change({ list: [], got: {} })} />
          </div>
          <div className="card">
            <div className="shopping__options">
              <div className="btn-group" role="group" aria-label="How to buy">
                <button className={saved.how === 'instant' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} aria-pressed={saved.how === 'instant'} onClick={() => change({ how: 'instant' })}>
                  Buy instantly
                </button>
                <button className={saved.how === 'order' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'} aria-pressed={saved.how === 'order'} onClick={() => change({ how: 'order' })}>
                  Place buy orders
                </button>
              </div>
              <label className="checkbox-label">
                <input type="checkbox" checked={saved.craft} onChange={event => change({ craft: event.target.checked })} />
                Craft when it is cheaper
              </label>
            </div>
            <Plan plan={plan} items={items} got={saved.got} onGot={got => change({ got })} />
          </div>
        </div>
      )}
    </div>
  );
}

function AddItems({ items, onAdd }) {
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [pasted, setPasted] = useState('');
  const [problem, setProblem] = useState('');

  const addOne = event => {
    event.preventDefault();
    const id = findItem(name, items);
    if (!id) return setProblem(name.trim() ? `The Bazaar has no item called ${name.trim()}. Choose one from the suggestions.` : 'Write the name of an item.');
    onAdd([{ id, qty: clampQty(qty) }]);
    setName('');
    setQty('1');
    setProblem('');
  };

  const addMany = () => {
    const { entries, unknown } = parseList(pasted, items);
    onAdd(entries);
    // What was not understood stays, so it can be corrected.
    setPasted(unknown.join('\n'));
    setProblem(unknown.length ? `${unknown.length === 1 ? 'One line is' : `${unknown.length} lines are`} not a Bazaar item. Correct the name and add it again.` : '');
  };

  return (
    <div className="card">
      <form className="shopping__add" onSubmit={addOne}>
        <div className="field">
          <label htmlFor="shopping-item">Item</label>
          <input id="shopping-item" type="text" list="shopping-items" autoComplete="off" placeholder="Enchanted Coal" value={name} onChange={event => setName(event.target.value)} />
          <datalist id="shopping-items">
            {[...items.keys()].map(id => <option key={id} value={nameOf(id, items)} />)}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="shopping-qty">How many</label>
          <input id="shopping-qty" type="number" min={1} value={qty} onChange={event => setQty(event.target.value)} />
        </div>
        <button className="btn-primary"><Plus size={14} /> Add item</button>
      </form>
      {problem && <p className="text-red shopping__problem" role="alert">{problem}</p>}
      <details>
        <summary>Paste a list</summary>
        <div className="field">
          <label htmlFor="shopping-paste">One item on each line</label>
          <textarea id="shopping-paste" rows={4} placeholder={'64 Enchanted Coal\n2k Wheat'} value={pasted} onChange={event => { setPasted(event.target.value); setProblem(''); }} />
        </div>
        <button className="btn-secondary btn-sm" disabled={!pasted.trim()} onClick={addMany}>Add all</button>
      </details>
    </div>
  );
}

function Needed({ plan, items, list, onList, onClear }) {
  const [copied, setCopied] = useState('');
  if (!list.length) return null;

  const copy = async () => {
    const link = `${window.location.origin}/shopping?list=${encodeURIComponent(listToText(list))}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied('Copied');
    } catch {
      setCopied('Copying is not allowed here');
    }
    setTimeout(() => setCopied(''), 3000);
  };

  return (
    <div className="card">
      <div className="card__title">What you need</div>
      <ul className="shopping__list">
        {plan.rows.map(row => (
          <li key={row.id}>
            <span>
              <b>{nameOf(row.id, items)}</b>
              {row.available
                ? <small>{row.crafted ? 'Craft' : 'Buy'}, {formatCoins(row.cost)}</small>
                : <small className="text-red">Nobody sells this right now</small>}
            </span>
            {/* Typing is free, and the number is corrected when the field is left. */}
            <input
              key={row.qty}
              type="number"
              min={1}
              defaultValue={row.qty}
              aria-label={`How many ${nameOf(row.id, items)}`}
              onKeyDown={event => event.key === 'Enter' && event.target.blur()}
              onBlur={event => {
                const qty = clampQty(event.target.value);
                event.target.value = qty;
                if (qty !== row.qty) onList(list.map(entry => (entry.id === row.id ? { ...entry, qty } : entry)));
              }}
            />
            <button className="btn-icon" aria-label={`Remove ${nameOf(row.id, items)}`} title="Remove" onClick={() => onList(list.filter(entry => entry.id !== row.id))}>
              <X size={14} />
            </button>
          </li>
        ))}
      </ul>
      <div className="shopping__actions">
        <button className="btn-secondary btn-sm" onClick={copy}><Link2 size={13} /> <span aria-live="polite">{copied || 'Copy link'}</span></button>
        <button className="btn-danger btn-sm" onClick={onClear}><Trash2 size={13} /> Clear list</button>
      </div>
    </div>
  );
}

function Plan({ plan, items, got, onGot }) {
  if (!plan.rows.length)
    return (
      <div className="empty-state">
        <ShoppingCart size={36} aria-hidden="true" />
        <span>Add an item to see the cheapest way to get it.</span>
      </div>
    );

  // A tick counts for the amount it was made for. When more is needed, it is open again.
  const has = row => got[row.id] >= row.qty;
  const left = plan.toBuy.filter(row => !has(row)).reduce((sum, row) => sum + row.cost, 0);

  return (
    <>
      <dl className="shopping__totals">
        <div><dt>Total</dt><dd className="text-gold">{formatCoins(plan.total)}</dd></div>
        <div><dt>Saved by crafting</dt><dd className="text-green">{formatCoins(plan.saved)}</dd></div>
        <div><dt>Left to buy</dt><dd>{formatCoins(left)}</dd></div>
      </dl>

      {plan.toBuy.length > 0 && (
        <>
          <div className="card__title"><ShoppingCart size={13} /> Buy</div>
          <ul className="shopping__plan">
            {plan.toBuy.map(row => (
              <li key={row.id} className={has(row) ? 'done' : ''}>
                <label>
                  <input
                    type="checkbox"
                    checked={has(row)}
                    onChange={event => {
                      const next = { ...got };
                      if (event.target.checked) next[row.id] = row.qty;
                      else delete next[row.id];
                      onGot(next);
                    }}
                  />
                  <span>
                    <b>{row.qty.toLocaleString()} {nameOf(row.id, items)}</b>
                    <small>
                      {row.price.toLocaleString(undefined, { maximumFractionDigits: 1 })} each
                      {row.scarce && <em> More than the Bazaar trades in a day</em>}
                    </small>
                  </span>
                </label>
                <span>{formatCoins(row.cost)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {plan.steps.length > 0 && (
        <>
          <div className="card__title"><Hammer size={13} /> Then craft, in this order</div>
          <ol className="shopping__plan">
            {plan.steps.map(step => <li key={step.id}><b>{step.qty.toLocaleString()} {nameOf(step.id, items)}</b></li>)}
          </ol>
        </>
      )}
      <p className="text-muted shopping__note">
        Prices are the best offers right now. A large purchase can use them up and cost more.
      </p>
    </>
  );
}
