import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import './ShopAdminWorkspace.css'

const money = (value) => new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(Number(value || 0))
const emptyProduct = { id: '', brand: '', model: '', category: 'Laptop', cpu: '', ram: '', storage: '', screen: '', gpu: '', description: '', warranty_days: '0', selling_price_ugx: '', cost_price_ugx: '', is_active: true }

export default function ShopAdminWorkspace({ shopId, role = 'accountant', initialTab = 'products' }) {
  const [tab, setTab] = useState(initialTab)
  const [products, setProducts] = useState([])
  const [units, setUnits] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [editingProduct, setEditingProduct] = useState(null)
  const [form, setForm] = useState(emptyProduct)
  const [costDrafts, setCostDrafts] = useState({})
  const [defaultCostDrafts, setDefaultCostDrafts] = useState({})
  const [costReasons, setCostReasons] = useState({})
  const [settingsForm, setSettingsForm] = useState({ name: '', legal_name: '', phone: '', email: '', address: '', city: '', country: 'Uganda', tax_registration_number: '', tax_label: 'VAT', default_tax_rate: '0', tax_inclusive: false })

  const isOwnerManager = ['owner', 'manager'].includes(role)
  const canCost = ['owner', 'manager', 'accountant'].includes(role)

  const load = useCallback(async () => {
    if (!shopId) return
    setLoading(true)
    setError('')
    try {
      const [productResult, unitResult, shopResult] = await Promise.all([
        supabase.from('products').select('id,sku,brand,model,title,category,cpu,ram,storage,screen,gpu,description,warranty_days,selling_price_ugx,cost_price_ugx,is_serialized,is_active,is_published').order('title', { ascending: true }),
        supabase.from('inventory_units').select('id,product_id,serial_number,asset_tag,status,condition,purchase_cost_ugx,products(title,sku,brand,model)').eq('shop_id', shopId).order('serial_number', { ascending: true }),
        supabase.from('shops').select('id,name,legal_name,phone,email,address,city,country,tax_registration_number,tax_label,default_tax_rate,tax_inclusive').eq('id', shopId).single(),
      ])
      if (productResult.error) throw productResult.error
      if (unitResult.error) throw unitResult.error
      if (shopResult.error) throw shopResult.error
      setProducts(productResult.data || [])
      setUnits(unitResult.data || [])
      const s = shopResult.data
      setSettingsForm({ name: s.name || '', legal_name: s.legal_name || '', phone: s.phone || '', email: s.email || '', address: s.address || '', city: s.city || '', country: s.country || 'Uganda', tax_registration_number: s.tax_registration_number || '', tax_label: s.tax_label || 'VAT', default_tax_rate: String(s.default_tax_rate ?? 0), tax_inclusive: Boolean(s.tax_inclusive) })
    } catch (loadError) {
      setError(loadError.message || 'Could not load shop administration data.')
    } finally {
      setLoading(false)
    }
  }, [shopId])

  useEffect(() => { load() }, [load])

  const missingDefaultCost = useMemo(() => products.filter((p) => p.is_active && p.cost_price_ugx == null), [products])
  const missingUnitCost = useMemo(() => units.filter((u) => u.purchase_cost_ugx == null), [units])
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter((p) => !q || [p.title,p.brand,p.model,p.sku,p.category,p.cpu,p.ram,p.storage,p.screen,p.gpu].some((v) => String(v || '').toLowerCase().includes(q)))
  }, [products, search])

  const beginEdit = (product) => {
    if (!isOwnerManager) return
    setEditingProduct(product.id)
    setForm({ id: product.id, brand: product.brand || '', model: product.model || '', category: product.category || '', cpu: product.cpu || '', ram: product.ram || '', storage: product.storage || '', screen: product.screen || '', gpu: product.gpu || '', description: product.description || '', warranty_days: String(product.warranty_days ?? 0), selling_price_ugx: String(product.selling_price_ugx ?? ''), cost_price_ugx: String(product.cost_price_ugx ?? ''), is_active: Boolean(product.is_active) })
    setError('')
    setNotice('')
  }

  const saveProduct = async (event) => {
    event.preventDefault()
    if (!isOwnerManager) return
    const selling = Number(form.selling_price_ugx)
    const cost = Number(form.cost_price_ugx)
    const warranty = Number(form.warranty_days)
    if (!form.brand.trim() || !form.model.trim() || !form.category.trim()) return setError('Brand, model and category are required.')
    if (![selling,cost,warranty].every(Number.isSafeInteger) || selling < 0 || cost < 0 || warranty < 0) return setError('Enter valid whole-number prices and warranty days.')
    setSaving('product')
    setError('')
    setNotice('')
    try {
      const { data, error: saveError } = await supabase.rpc('update_product_catalogue', {
        p_shop_id: shopId, p_product_id: form.id, p_brand: form.brand.trim(), p_model: form.model.trim(),
        p_category: form.category.trim(), p_cpu: form.cpu.trim() || null, p_ram: form.ram.trim() || null,
        p_storage: form.storage.trim() || null, p_screen: form.screen.trim() || null, p_gpu: form.gpu.trim() || null,
        p_description: form.description.trim() || null, p_warranty_days: warranty,
        p_selling_price_ugx: selling, p_cost_price_ugx: cost, p_is_active: form.is_active,
      })
      if (saveError) throw saveError
      if (!data?.success) throw new Error('The product update was not confirmed.')
      setNotice((data.sku || 'Product') + ' updated successfully. Product photographs are managed by the separate catalogue app.')
      setEditingProduct(null)
      setForm(emptyProduct)
      await load()
    } catch (saveError) {
      setError(saveError.message || 'Could not update product.')
    } finally {
      setSaving('')
    }
  }

  const saveUnitCost = async (unit) => {
    const value = Number(costDrafts[unit.id])
    const reason = (costReasons[unit.id] || '').trim()
    if (!Number.isSafeInteger(value) || value < 0 || reason.length < 3) return setError('Enter a whole-number purchase cost and a reason of at least 3 characters.')
    setSaving('unit-' + unit.id)
    setError('')
    setNotice('')
    try {
      const { data, error: updateError } = await supabase.rpc('update_inventory_unit_purchase_cost', { p_shop_id: shopId, p_inventory_unit_id: unit.id, p_cost_ugx: value, p_reason: reason })
      if (updateError) throw updateError
      if (!data?.success) throw new Error('Unit cost was not saved.')
      setNotice((data.serial_number || 'Unit') + ' purchase cost updated.')
      setCostDrafts((v) => ({ ...v, [unit.id]: '' }))
      await load()
    } catch (updateError) {
      setError(updateError.message || 'Could not save this serial number cost.')
    } finally {
      setSaving('')
    }
  }

  const applyDefaultCost = async (product) => {
    const value = Number(defaultCostDrafts[product.id])
    if (!Number.isSafeInteger(value) || value < 0) return setError('Enter a whole-number product purchase cost.')
    if (!window.confirm('Set ' + product.title + ' default purchase cost to UGX ' + money(value) + ' and apply it only to serialized units with no recorded cost? Existing unit costs will remain unchanged.')) return
    setSaving('bulk-' + product.id)
    setError('')
    setNotice('')
    try {
      const { data, error: updateError } = await supabase.rpc('apply_default_cost_to_missing_units', { p_shop_id: shopId, p_product_id: product.id, p_cost_ugx: value, p_reason: 'Historical stock cost reconciliation approved by an authorized finance user.' })
      if (updateError) throw updateError
      if (!data?.success) throw new Error('Default cost reconciliation did not complete.')
      setNotice(product.title + ': default cost saved. ' + data.unit_records_updated + ' missing unit cost(s) filled. Existing individual costs were preserved.')
      setDefaultCostDrafts((v) => ({ ...v, [product.id]: '' }))
      await load()
    } catch (updateError) {
      setError(updateError.message || 'Could not apply the product default cost.')
    } finally {
      setSaving('')
    }
  }

  const saveBusinessSettings = async (event) => {
    event.preventDefault()
    if (!isOwnerManager) return
    const rate = Number(settingsForm.default_tax_rate)
    if (!settingsForm.name.trim() || !Number.isFinite(rate) || rate < 0 || rate > 100) return setError('Enter a business name and a valid tax rate between 0 and 100.')
    setSaving('settings')
    setError('')
    setNotice('')
    try {
      const { data, error: saveError } = await supabase.rpc('update_shop_business_settings', {
        p_shop_id: shopId, p_name: settingsForm.name.trim(), p_legal_name: settingsForm.legal_name.trim() || null,
        p_phone: settingsForm.phone.trim() || null, p_email: settingsForm.email.trim() || null,
        p_address: settingsForm.address.trim() || null, p_city: settingsForm.city.trim() || null,
        p_country: settingsForm.country.trim() || 'Uganda',
        p_tax_registration_number: settingsForm.tax_registration_number.trim() || null,
        p_tax_label: settingsForm.tax_label.trim() || 'VAT', p_default_tax_rate: rate,
        p_tax_inclusive: Boolean(settingsForm.tax_inclusive),
      })
      if (saveError) throw saveError
      if (!data?.success) throw new Error('Business settings were not saved.')
      setNotice('Business settings saved. New sales will use the configured default tax rate.')
      await load()
    } catch (saveError) {
      setError(saveError.message || 'Could not save business settings.')
    } finally {
      setSaving('')
    }
  }

  return (
    <section className="shop-admin-workspace">
      <div className="shop-admin-heading">
        <div><span className="shop-admin-eyebrow">STAGYON ADMINISTRATION</span><h2>{tab === 'products' ? 'Product editor' : tab === 'costs' ? 'Inventory costing' : 'Business settings'}</h2><p>Manage catalogue information, purchase costs and shop details. Product photographs stay in the separate catalogue app.</p></div>
        <button type="button" className="shop-admin-refresh" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
      </div>
      <div className="shop-admin-tabs">
        <button type="button" className={tab === 'products' ? 'active' : ''} onClick={() => { setTab('products'); setError(''); setNotice('') }}>Products</button>
        <button type="button" className={tab === 'costs' ? 'active' : ''} onClick={() => { setTab('costs'); setError(''); setNotice('') }}>Purchase costs <span>{missingDefaultCost.length + missingUnitCost.length}</span></button>
        <button type="button" className={tab === 'settings' ? 'active' : ''} onClick={() => { setTab('settings'); setError(''); setNotice('') }}>Business settings</button>
      </div>
      {error && <div className="shop-admin-message error" role="alert">{error}</div>}
      {notice && <div className="shop-admin-message success" role="status">{notice}</div>}
      {loading && <div className="shop-admin-empty">Loading shop records…</div>}

      {!loading && tab === 'products' && <div className="shop-admin-grid">
        <section className="shop-admin-panel">
          <div className="shop-admin-panel-head"><div><h3>Existing product catalogue</h3><p>{products.length} records. No product photographs are stored here.</p></div></div>
          <input className="shop-admin-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brand, model, SKU or specification…" />
          <div className="shop-admin-product-list">
            {filteredProducts.map((p) => <button key={p.id} type="button" className={'shop-admin-product ' + (editingProduct === p.id ? 'selected' : '')} onClick={() => beginEdit(p)}>
              <span><strong>{p.title}</strong><small>{p.sku} · {p.category} · {p.is_serialized ? 'Serialized' : 'Quantity tracked'}</small></span>
              <span className="shop-admin-product-price">UGX {money(p.selling_price_ugx)}</span>
              <em className={p.is_active ? 'active' : 'inactive'}>{p.is_active ? 'Active' : 'Archived'}</em>
            </button>)}
            {!filteredProducts.length && <div className="shop-admin-empty">No products match this search.</div>}
          </div>
        </section>
        <section className="shop-admin-panel">
          <div className="shop-admin-panel-head"><div><h3>{editingProduct ? 'Edit product information' : 'Select a product'}</h3><p>Changes are saved in the audit log.</p></div></div>
          {!isOwnerManager ? <p className="shop-admin-muted">Only Owners and Managers can edit product records.</p> : editingProduct ? <form className="shop-admin-form" onSubmit={saveProduct}>
            <div className="shop-admin-field"><label>Brand</label><input value={form.brand} onChange={(e) => setForm((v) => ({ ...v, brand: e.target.value }))} required /></div>
            <div className="shop-admin-field"><label>Model</label><input value={form.model} onChange={(e) => setForm((v) => ({ ...v, model: e.target.value }))} required /></div>
            <div className="shop-admin-field"><label>Category</label><input value={form.category} onChange={(e) => setForm((v) => ({ ...v, category: e.target.value }))} required /></div>
            <div className="shop-admin-field"><label>Processor</label><input value={form.cpu} onChange={(e) => setForm((v) => ({ ...v, cpu: e.target.value }))} /></div>
            <div className="shop-admin-field"><label>RAM</label><input value={form.ram} onChange={(e) => setForm((v) => ({ ...v, ram: e.target.value }))} /></div>
            <div className="shop-admin-field"><label>Storage</label><input value={form.storage} onChange={(e) => setForm((v) => ({ ...v, storage: e.target.value }))} /></div>
            <div className="shop-admin-field"><label>Screen</label><input value={form.screen} onChange={(e) => setForm((v) => ({ ...v, screen: e.target.value }))} /></div>
            <div className="shop-admin-field"><label>Graphics</label><input value={form.gpu} onChange={(e) => setForm((v) => ({ ...v, gpu: e.target.value }))} /></div>
            <div className="shop-admin-field"><label>Selling price (UGX)</label><input type="number" min="0" step="1" value={form.selling_price_ugx} onChange={(e) => setForm((v) => ({ ...v, selling_price_ugx: e.target.value }))} required /></div>
            <div className="shop-admin-field"><label>Default purchase cost (UGX)</label><input type="number" min="0" step="1" value={form.cost_price_ugx} onChange={(e) => setForm((v) => ({ ...v, cost_price_ugx: e.target.value }))} required /></div>
            <div className="shop-admin-field"><label>Warranty (days)</label><input type="number" min="0" step="1" value={form.warranty_days} onChange={(e) => setForm((v) => ({ ...v, warranty_days: e.target.value }))} /></div>
            <div className="shop-admin-field full"><label>Description / notes</label><textarea rows="3" value={form.description} onChange={(e) => setForm((v) => ({ ...v, description: e.target.value }))} /></div>
            <label className="shop-admin-toggle"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm((v) => ({ ...v, is_active: e.target.checked }))} /> Product is active in the catalogue</label>
            <p className="shop-admin-muted full">SKU and stock tracking type are protected after product creation so serial and stock history stays intact.</p>
            <div className="shop-admin-actions full"><button type="button" className="shop-admin-secondary" onClick={() => { setEditingProduct(null); setForm(emptyProduct) }}>Cancel</button><button type="submit" disabled={saving === 'product'}>{saving === 'product' ? 'Saving…' : 'Save product changes'}</button></div>
          </form> : <div className="shop-admin-empty">Choose a product from the catalogue to edit its details.</div>}
        </section>
      </div>}

      {!loading && tab === 'costs' && <div className="shop-admin-cost-layout">
        <section className="shop-admin-panel">
          <div className="shop-admin-panel-head"><div><h3>Product default purchase costs</h3><p>Fill missing product costs, and optionally apply the default only to serial units with no recorded cost. Existing individual costs stay unchanged.</p></div></div>
          <div className="shop-admin-cost-list">
            {products.filter((p) => p.is_active).map((p) => {
              const missingCount = units.filter((u) => u.product_id === p.id && u.purchase_cost_ugx == null).length
              if (p.cost_price_ugx != null && !missingCount) return null
              return <div className="shop-admin-cost-row" key={p.id}>
                <div><strong>{p.title}</strong><small>{p.sku} · {missingCount} serial cost(s) missing · {p.cost_price_ugx == null ? 'Default cost missing' : 'Default UGX ' + money(p.cost_price_ugx)}</small></div>
                <input aria-label={'Default purchase cost for ' + p.title} type="number" min="0" step="1" value={defaultCostDrafts[p.id] ?? (p.cost_price_ugx == null ? '' : String(p.cost_price_ugx))} onChange={(e) => setDefaultCostDrafts((v) => ({ ...v, [p.id]: e.target.value }))} placeholder="Enter cost in UGX" />
                <button type="button" onClick={() => applyDefaultCost(p)} disabled={!canCost || saving === 'bulk-' + p.id}>{saving === 'bulk-' + p.id ? 'Saving…' : 'Apply to missing costs'}</button>
              </div>
            })}
            {!missingDefaultCost.length && !missingUnitCost.length && <div className="shop-admin-empty">All active products and recorded serialized units have purchase costs.</div>}
          </div>
        </section>
        <section className="shop-admin-panel">
          <div className="shop-admin-panel-head"><div><h3>Individual serial costs</h3><p>Use this when laptops of the same model had different purchase costs.</p></div><span className="shop-admin-count">{missingUnitCost.length} missing</span></div>
          {missingUnitCost.length ? <div className="shop-admin-unit-list">
            {missingUnitCost.map((u) => <div className="shop-admin-unit-row" key={u.id}>
              <div><strong>{u.serial_number || u.asset_tag || 'Unlabelled unit'}</strong><small>{u.products?.title || 'Product'} · {u.products?.sku || 'No SKU'} · {u.status.replaceAll('_',' ')}</small></div>
              <input aria-label={'Purchase cost for ' + u.serial_number} type="number" min="0" step="1" value={costDrafts[u.id] || ''} onChange={(e) => setCostDrafts((v) => ({ ...v, [u.id]: e.target.value }))} placeholder="Cost (UGX)" />
              <input aria-label={'Reason for ' + u.serial_number} value={costReasons[u.id] || ''} onChange={(e) => setCostReasons((v) => ({ ...v, [u.id]: e.target.value }))} placeholder="Reason / source" />
              <button type="button" onClick={() => saveUnitCost(u)} disabled={!canCost || saving === 'unit-' + u.id}>{saving === 'unit-' + u.id ? 'Saving…' : 'Save cost'}</button>
            </div>)}
          </div> : <div className="shop-admin-empty">All recorded serial units have individual purchase costs.</div>}
        </section>
      </div>}

      {!loading && tab === 'settings' && <section className="shop-admin-panel shop-admin-settings">
        <div className="shop-admin-panel-head"><div><h3>Business identity and document details</h3><p>These details appear on printed quotations, invoices, receipts and Workshop documents.</p></div></div>
        {!isOwnerManager ? <p className="shop-admin-muted">Only Owners and Managers can change shop-wide business settings.</p> : <form className="shop-admin-form" onSubmit={saveBusinessSettings}>
          <div className="shop-admin-field"><label>Trading name</label><input value={settingsForm.name} onChange={(e) => setSettingsForm((v) => ({ ...v, name: e.target.value }))} required /></div>
          <div className="shop-admin-field"><label>Legal business name</label><input value={settingsForm.legal_name} onChange={(e) => setSettingsForm((v) => ({ ...v, legal_name: e.target.value }))} /></div>
          <div className="shop-admin-field"><label>Business phone</label><input type="tel" value={settingsForm.phone} onChange={(e) => setSettingsForm((v) => ({ ...v, phone: e.target.value }))} /></div>
          <div className="shop-admin-field"><label>Business email</label><input type="email" value={settingsForm.email} onChange={(e) => setSettingsForm((v) => ({ ...v, email: e.target.value }))} /></div>
          <div className="shop-admin-field full"><label>Address</label><input value={settingsForm.address} onChange={(e) => setSettingsForm((v) => ({ ...v, address: e.target.value }))} /></div>
          <div className="shop-admin-field"><label>City / town</label><input value={settingsForm.city} onChange={(e) => setSettingsForm((v) => ({ ...v, city: e.target.value }))} /></div>
          <div className="shop-admin-field"><label>Country</label><input value={settingsForm.country} onChange={(e) => setSettingsForm((v) => ({ ...v, country: e.target.value }))} /></div>
          <div className="shop-admin-field"><label>Tax registration number / TIN</label><input value={settingsForm.tax_registration_number} onChange={(e) => setSettingsForm((v) => ({ ...v, tax_registration_number: e.target.value }))} /></div>
          <div className="shop-admin-field"><label>Tax label</label><input value={settingsForm.tax_label} onChange={(e) => setSettingsForm((v) => ({ ...v, tax_label: e.target.value }))} placeholder="VAT" /></div>
          <div className="shop-admin-field"><label>Default tax rate (%)</label><input type="number" min="0" max="100" step="0.01" value={settingsForm.default_tax_rate} onChange={(e) => setSettingsForm((v) => ({ ...v, default_tax_rate: e.target.value }))} /></div>
          <label className="shop-admin-toggle"><input type="checkbox" checked={settingsForm.tax_inclusive} onChange={(e) => setSettingsForm((v) => ({ ...v, tax_inclusive: e.target.checked }))} /> Selling prices include the configured tax</label>
          <p className="shop-admin-muted full">Currency remains UGX. Confirm the correct tax rate and registration details with your accountant before using tax amounts on customer documents.</p>
          <div className="shop-admin-actions full"><button type="submit" disabled={saving === 'settings'}>{saving === 'settings' ? 'Saving…' : 'Save business settings'}</button></div>
        </form>}
      </section>}
    </section>
  )
}
