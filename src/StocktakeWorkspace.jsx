import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import './StocktakeWorkspace.css'

const formatDate = (value) => value ? new Date(value).toLocaleString('en-UG') : '—'
const badgeClass = (status) => ['approved','counting'].includes(status) ? 'good' : ['submitted'].includes(status) ? 'warning' : ['rejected','cancelled'].includes(status) ? 'bad' : 'neutral'

export default function StocktakeWorkspace({ shopId, role = 'accountant' }) {
  const [sessions, setSessions] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [notes, setNotes] = useState('')
  const [serialInput, setSerialInput] = useState('')
  const [quantityDrafts, setQuantityDrafts] = useState({})
  const [reviewNotes, setReviewNotes] = useState('')
  const [mode, setMode] = useState('session')

  const canOpen = ['owner','manager','accountant'].includes(role)
  const canCount = ['owner','manager','accountant','technician'].includes(role)
  const canApprove = ['owner','manager'].includes(role)
  const selected = sessions.find((session) => session.id === selectedId) || null
  const countedSerials = items.filter((item) => item.item_type !== 'quantity' && Number(item.counted_quantity || 0) > 0)
  const quantityItems = items.filter((item) => item.item_type === 'quantity')
  const exceptionItems = items.filter((item) => ['unexpected_serial','unknown_serial'].includes(item.item_type))
  const varianceRows = items.map((item) => ({
    ...item,
    actual: item.counted_quantity == null ? 0 : Number(item.counted_quantity),
    variance: Number(item.counted_quantity ?? 0) - Number(item.expected_quantity || 0),
  }))
  const totalShort = varianceRows.filter((item) => item.variance < 0).length
  const totalSurplus = varianceRows.filter((item) => item.variance > 0).length

  const loadSessions = useCallback(async () => {
    if (!shopId) return
    setLoading(true)
    setError('')
    try {
      const { data, error: loadError } = await supabase.from('inventory_stocktakes')
        .select('id,reference,status,notes,review_notes,created_by,submitted_by,reviewed_by,started_at,submitted_at,reviewed_at')
        .eq('shop_id', shopId).order('started_at', { ascending: false }).limit(50)
      if (loadError) throw loadError
      const rows = data || []
      setSessions(rows)
      if (!selectedId && rows.length) setSelectedId(rows[0].id)
      if (selectedId && !rows.some((row) => row.id === selectedId)) setSelectedId(rows[0]?.id || '')
    } catch (loadError) {
      setError(loadError.message || 'Could not load stock-taking sessions.')
    } finally {
      setLoading(false)
    }
  }, [shopId, selectedId])

  const loadItems = useCallback(async (sessionId) => {
    if (!sessionId || !shopId) { setItems([]); return }
    const { data, error: loadError } = await supabase.from('inventory_stocktake_items')
      .select('id,shop_id,stocktake_id,product_id,inventory_unit_id,serial_number,product_title_snapshot,sku_snapshot,expected_status,expected_quantity,counted_quantity,item_type,counted_at,notes')
      .eq('shop_id', shopId).eq('stocktake_id', sessionId)
      .order('item_type', { ascending: true }).order('product_title_snapshot', { ascending: true })
    if (loadError) throw loadError
    setItems(data || [])
    setQuantityDrafts((current) => {
      const next = { ...current }
      for (const item of data || []) if (item.item_type === 'quantity' && next[item.id] === undefined && item.counted_quantity != null) next[item.id] = String(item.counted_quantity)
      return next
    })
  }, [shopId])

  useEffect(() => { loadSessions() }, [loadSessions])
  useEffect(() => {
    loadItems(selectedId).catch((loadError) => setError(loadError.message || 'Could not load the count details.'))
  }, [selectedId, loadItems])

  const startSession = async () => {
    setBusy('start')
    setError('')
    setNotice('')
    try {
      const { data, error: createError } = await supabase.rpc('create_inventory_stocktake', { p_shop_id: shopId, p_notes: notes.trim() || null })
      if (createError) throw createError
      if (!data?.success) throw new Error('Stock-taking session was not created.')
      setNotice('Stock-taking session ' + data.reference + ' opened. Expected balances are hidden from counters.')
      setNotes('')
      await loadSessions()
      setSelectedId(data.stocktake_id)
      setMode('count')
    } catch (createError) {
      setError(createError.message || 'Could not open stock-taking session.')
    } finally {
      setBusy('')
    }
  }

  const scanSerial = async (event) => {
    event.preventDefault()
    const serial = serialInput.trim()
    if (!serial || !selected) return
    setBusy('serial')
    setError('')
    setNotice('')
    try {
      const { data, error: scanError } = await supabase.rpc('record_inventory_stocktake_serial', { p_stocktake_id: selected.id, p_serial_number: serial })
      if (scanError) throw scanError
      if (!data?.success) throw new Error('Serial number was not recorded.')
      if (data.match === 'expected_serial') {
        setNotice('Serial verified: ' + data.serial_number + ' · ' + data.product_title)
      } else if (data.match === 'unexpected_known_serial') {
        setNotice('Exception: ' + data.serial_number + ' exists in Stagyon records with status ' + data.current_status + '. Resolve through the correct stock or return workflow.')
      } else {
        setNotice('Exception: ' + data.serial_number + ' is not registered in Stagyon inventory. Verify the device before approval.')
      }
      setSerialInput('')
      await loadItems(selected.id)
    } catch (scanError) {
      setError(scanError.message || 'Could not record this serial number.')
    } finally {
      setBusy('')
    }
  }

  const saveQuantity = async (item) => {
    const value = Number(quantityDrafts[item.id])
    if (!Number.isSafeInteger(value) || value < 0) {
      setError('Enter a whole-number physical count of zero or more.')
      return
    }
    setBusy('quantity-' + item.id)
    setError('')
    setNotice('')
    try {
      const { data, error: countError } = await supabase.rpc('record_inventory_stocktake_quantity', {
        p_stocktake_id: selected.id, p_product_id: item.product_id, p_counted_quantity: value,
      })
      if (countError) throw countError
      if (!data?.success) throw new Error('Physical count was not saved.')
      setNotice(item.product_title_snapshot + ' physical count saved.')
      await loadItems(selected.id)
    } catch (countError) {
      setError(countError.message || 'Could not save this physical count.')
    } finally {
      setBusy('')
    }
  }

  const submitCount = async () => {
    if (!selected) return
    if (!window.confirm('Submit this physical stock count for independent review? The count will be locked for counters.')) return
    setBusy('submit')
    setError('')
    setNotice('')
    try {
      const { data, error: submitError } = await supabase.rpc('submit_inventory_stocktake', { p_stocktake_id: selected.id })
      if (submitError) throw submitError
      if (!data?.success) throw new Error('Stock count was not submitted.')
      setNotice(selected.reference + ' submitted for Owner or Manager review.')
      await loadSessions()
      await loadItems(selected.id)
    } catch (submitError) {
      setError(submitError.message || 'Could not submit the stock count.')
    } finally {
      setBusy('')
    }
  }

  const review = async (decision) => {
    if (!selected) return
    const summary = decision === 'approve'
      ? 'Approve the physical count and apply its inventory differences? Missing serialized devices will be written off and quantity variances will be adjusted.'
      : 'Reject this stock count and return it for a new count?'
    if (!window.confirm(summary)) return
    setBusy(decision)
    setError('')
    setNotice('')
    try {
      const { data, error: reviewError } = await supabase.rpc('review_inventory_stocktake', {
        p_stocktake_id: selected.id, p_decision: decision, p_notes: reviewNotes.trim() || null,
      })
      if (reviewError) throw reviewError
      if (!data?.success) throw new Error('Review action was not completed.')
      setNotice(decision === 'approve'
        ? selected.reference + ' approved. ' + Number(data.adjustments_applied || 0) + ' inventory adjustment(s) applied.'
        : selected.reference + ' rejected.')
      await loadSessions()
      await loadItems(selected.id)
    } catch (reviewError) {
      setError(reviewError.message || 'Could not review this stock-taking session.')
    } finally {
      setBusy('')
    }
  }

  const approvedVarianceRows = useMemo(() => varianceRows.filter((item) => item.variance !== 0), [varianceRows])

  return (
    <section className="stocktake-workspace">
      <div className="stocktake-heading">
        <div><span>STAGYON INVENTORY CONTROL</span><h2>Physical stock taking</h2><p>Scan laptop serial numbers and count quantity-tracked stock. Differences require independent approval.</p></div>
        <button type="button" className="stocktake-refresh" onClick={() => { loadSessions(); if (selectedId) loadItems(selectedId) }} disabled={loading}>Refresh</button>
      </div>
      {error && <div className="stocktake-alert error" role="alert">{error}</div>}
      {notice && <div className="stocktake-alert success" role="status">{notice}</div>}

      <div className="stocktake-layout">
        <aside className="stocktake-panel stocktake-session-list">
          <div className="stocktake-panel-heading"><div><h3>Count sessions</h3><p>Latest stock-taking activity</p></div><b>{sessions.length}</b></div>
          {canOpen && <div className="stocktake-start">
            <label>Opening note</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Full shop count, month-end count…" />
            <button type="button" onClick={startSession} disabled={busy === 'start' || sessions.some((s) => ['counting','submitted'].includes(s.status))}>{busy === 'start' ? 'Opening…' : 'Start new stock take'}</button>
          </div>}
          <div className="stocktake-sessions">
            {sessions.map((session) => <button key={session.id} type="button" className={'stocktake-session ' + (selectedId === session.id ? 'selected' : '')} onClick={() => { setSelectedId(session.id); setMode('session'); setError(''); setNotice('') }}>
              <span><strong>{session.reference}</strong><small>{formatDate(session.started_at)}</small></span>
              <em className={badgeClass(session.status)}>{session.status.replaceAll('_',' ')}</em>
            </button>)}
            {!sessions.length && <div className="stocktake-empty">No stock-taking sessions yet.</div>}
          </div>
        </aside>

        <div className="stocktake-main">
          {!selected && <section className="stocktake-panel stocktake-empty">Start a session to count physical stock.</section>}
          {selected && <section className="stocktake-panel">
            <div className="stocktake-panel-heading">
              <div><span className="stocktake-reference">{selected.reference}</span><h3>{selected.status === 'counting' ? 'Physical count in progress' : selected.status === 'submitted' ? 'Awaiting independent review' : 'Stock-taking result'}</h3><p>Opened {formatDate(selected.started_at)}</p></div>
              <em className={badgeClass(selected.status)}>{selected.status.replaceAll('_',' ')}</em>
            </div>
            {selected.status === 'counting' && canCount && <div className="stocktake-counting">
              <div className="stocktake-counter-summary">
                <div><strong>{countedSerials.length}</strong><span>Serials scanned</span></div>
                <div><strong>{quantityItems.filter((item) => item.counted_quantity != null).length}/{quantityItems.length}</strong><span>Accessory counts saved</span></div>
                <div><strong>{exceptionItems.length}</strong><span>Serial exceptions</span></div>
              </div>
              <form className="stocktake-scan-form" onSubmit={scanSerial}>
                <label htmlFor="stocktake-serial">Scan or enter laptop serial number</label>
                <div><input id="stocktake-serial" autoFocus value={serialInput} onChange={(e) => setSerialInput(e.target.value)} placeholder="Scan barcode or type serial, then press Enter" /><button type="submit" disabled={busy === 'serial' || !serialInput.trim()}>{busy === 'serial' ? 'Checking…' : 'Record serial'}</button></div>
                <small>USB barcode scanners that type into the focused field work here. The counter does not see expected stock quantities.</small>
              </form>
              <div className="stocktake-quantity-list">
                <div className="stocktake-subheading"><h4>Quantity-tracked accessories</h4><span>Enter the number physically counted</span></div>
                {quantityItems.map((item) => <div className="stocktake-quantity-row" key={item.id}>
                  <div><strong>{item.product_title_snapshot}</strong><small>{item.sku_snapshot || 'No SKU'}</small></div>
                  <input type="number" min="0" step="1" value={quantityDrafts[item.id] ?? ''} onChange={(e) => setQuantityDrafts((v) => ({ ...v, [item.id]: e.target.value }))} placeholder="Physical count" aria-label={'Physical count for ' + item.product_title_snapshot} />
                  <button type="button" onClick={() => saveQuantity(item)} disabled={busy === 'quantity-' + item.id || quantityDrafts[item.id] === undefined}>{busy === 'quantity-' + item.id ? 'Saving…' : 'Save count'}</button>
                </div>)}
              </div>
              {!!countedSerials.length && <div className="stocktake-scanned-list">
                <div className="stocktake-subheading"><h4>Serials recorded in this count</h4><span>{countedSerials.length} captured</span></div>
                {countedSerials.map((item) => <div className="stocktake-scanned-row" key={item.id}><strong>{item.serial_number}</strong><span>{item.product_title_snapshot}</span><em className={item.item_type === 'serialized' ? 'good' : 'warning'}>{item.item_type.replaceAll('_',' ')}</em></div>)}
              </div>}
              <div className="stocktake-submit-row"><p>Before submitting, confirm all sections and devices have been physically checked. Missing serials will be included in the variance report.</p><button type="button" onClick={submitCount} disabled={busy === 'submit'}>{busy === 'submit' ? 'Submitting…' : 'Submit count for approval'}</button></div>
            </div>}

            {selected.status === 'submitted' && canApprove && <div className="stocktake-review">
              <div className="stocktake-review-stats">
                <div><strong>{countedSerials.length}</strong><span>Serials scanned</span></div>
                <div><strong>{totalShort}</strong><span>Short items</span></div>
                <div><strong>{totalSurplus}</strong><span>Surplus items</span></div>
                <div><strong>{exceptionItems.length}</strong><span>Serial exceptions</span></div>
              </div>
              <div className="stocktake-variance-table">
                <table><thead><tr><th>Product / serial</th><th>System count</th><th>Physical count</th><th>Difference</th><th>Result</th></tr></thead><tbody>
                  {varianceRows.map((item) => <tr key={item.id}>
                    <td><strong>{item.item_type === 'quantity' ? item.product_title_snapshot : (item.serial_number || 'Unregistered serial')}</strong><small>{item.sku_snapshot || item.expected_status || item.item_type}</small></td>
                    <td>{item.expected_quantity}</td><td>{item.actual}</td><td className={item.variance < 0 ? 'shortage' : item.variance > 0 ? 'surplus' : ''}>{item.variance > 0 ? '+' : ''}{item.variance}</td>
                    <td>{item.item_type === 'unknown_serial' ? 'Unknown serial' : item.item_type === 'unexpected_serial' ? 'Unexpected serial' : item.variance < 0 ? 'Shortage' : item.variance > 0 ? 'Surplus' : 'Matched'}</td>
                  </tr>)}
                </tbody></table>
              </div>
              {exceptionItems.length > 0 && <div className="stocktake-alert error">This count contains unknown or unexpected serials. Use the normal stock-receiving or returns workflow to resolve them, then recount before approval.</div>}
              <label className="stocktake-review-note">Review note<textarea rows="2" value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Record the review and any physical evidence checked." /></label>
              <div className="stocktake-review-actions"><button type="button" className="reject" onClick={() => review('reject')} disabled={busy === 'reject' || busy === 'approve'}>Reject and recount</button><button type="button" onClick={() => review('approve')} disabled={busy === 'approve' || busy === 'reject' || exceptionItems.length > 0}>{busy === 'approve' ? 'Applying adjustments…' : 'Approve count and apply adjustments'}</button></div>
              <p className="stocktake-footnote">The employee who submitted the count cannot approve the same session. Quantity changes use audited stock movements. Missing serialized devices are written off only after approval.</p>
            </div>}

            {selected.status === 'submitted' && !canApprove && <div className="stocktake-empty">This count has been submitted. An Owner or Manager must review the differences.</div>}
            {['approved','rejected','cancelled'].includes(selected.status) && <div className="stocktake-final">
              <div className="stocktake-review-stats"><div><strong>{items.length}</strong><span>Items reviewed</span></div><div><strong>{approvedVarianceRows.length}</strong><span>Variance lines</span></div></div>
              {selected.review_notes && <p><strong>Reviewer note:</strong> {selected.review_notes}</p>}
              <p>Reviewed {formatDate(selected.reviewed_at)}</p>
              <div className="stocktake-variance-table"><table><thead><tr><th>Product / serial</th><th>System</th><th>Counted</th><th>Difference</th></tr></thead><tbody>
                {varianceRows.map((item) => <tr key={item.id}><td>{item.product_title_snapshot} {item.serial_number ? '· ' + item.serial_number : ''}</td><td>{item.expected_quantity}</td><td>{item.actual}</td><td>{item.variance > 0 ? '+' : ''}{item.variance}</td></tr>)}
              </tbody></table></div>
            </div>}
          </section>}
        </div>
      </div>
    </section>
  )
}
