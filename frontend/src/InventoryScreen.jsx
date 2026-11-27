import React,{useEffect,useMemo,useState}from'react'
import{Alert,Box,Button,Card,CardContent,Checkbox,Chip,Dialog,DialogActions,DialogContent,DialogTitle,Divider,FormControl,FormControlLabel,IconButton,InputLabel,MenuItem,Select,Stack,Tab,Tabs,TextField,Tooltip,Typography}from'@mui/material'
import AddIcon from'@mui/icons-material/Add'
import DeleteOutlineIcon from'@mui/icons-material/DeleteOutline'
import EditIcon from'@mui/icons-material/Edit'
import{ supabase }from'./supabase.js'
const today=()=>new Date().toISOString().slice(0,10),fmt=d=>d?new Date(d).toLocaleDateString('es-CR'):'',money=(n,c)=>new Intl.NumberFormat('es-CR',{style:'currency',currency:c}).format(Number(n||0)),blankItem=()=>({product_id:'',quantity:'1',unit_cost:'',expiry_date:''})
export default function InventoryScreen({organization,userId,role,navigationTarget,onNavigationConsumed}){
  const [products,setProducts]=useState([])
  const [containers,setContainers]=useState([])
  const [movements,setMovements]=useState([])
  const [suppliers,setSuppliers]=useState([])
  const [purchases,setPurchases]=useState([])
  const [purchaseItems,setPurchaseItems]=useState([])
  const [purchaseOpen,setPurchaseOpen]=useState(false)
  const [editingPurchase,setEditingPurchase]=useState(null)
  const [supplierOpen,setSupplierOpen]=useState(false)
  const [stockOpen,setStockOpen]=useState(false)
  const [stockProduct,setStockProduct]=useState(null)
  const [advancedOpen,setAdvancedOpen]=useState(false)
  const [advancedTab,setAdvancedTab]=useState('purchases')
  const [error,setError]=useState('')

  const load=async()=>{
    setError('')
    const[p,c,m,s,pu,pi]=await Promise.all([
      supabase.from('products').select('*').eq('organization_id',organization.id).eq('active',true).order('name'),
      supabase.from('inventory_containers').select('*').eq('organization_id',organization.id).order('created_at',{ascending:false}),
      supabase.from('inventory_movements').select('*,products(name)').eq('organization_id',organization.id).order('created_at',{ascending:false}).limit(100),
      supabase.from('suppliers').select('*').eq('organization_id',organization.id).eq('active',true).order('name'),
      supabase.from('purchases').select('*,suppliers(name)').eq('organization_id',organization.id).order('purchase_date',{ascending:false}).limit(50),
      supabase.from('purchase_items').select('*,products(name)').eq('organization_id',organization.id)
    ])
    if([p,c,m,s,pu,pi].some(x=>x.error))setError('No se pudo cargar el inventario.')
    else{
      setProducts(p.data||[])
      setContainers(c.data||[])
      setMovements(m.data||[])
      setSuppliers(s.data||[])
      setPurchases(pu.data||[])
      setPurchaseItems(pi.data||[])
    }
  }

  useEffect(()=>{load()},[organization.id])

  useEffect(()=>{
    if(navigationTarget?.type!=='purchase'||!purchases.length)return
    const p=purchases.find(x=>x.id===navigationTarget.id)
    if(p){
      setAdvancedOpen(true)
      setAdvancedTab('purchases')
      setEditingPurchase(p)
      setPurchaseOpen(true)
      onNavigationConsumed?.()
    }
  },[navigationTarget,purchases])

  const rows=useMemo(()=>products.map(p=>{
    const pc=containers.filter(c=>c.product_id===p.id)
    const total=pc.filter(c=>c.status==='closed'||c.status==='open').length
    return{...p,total,low:total<=Number(p.low_stock_threshold||0)}
  }),[products,containers])

  const openStock=product=>{setStockProduct(product);setStockOpen(true)}
  const openNewPurchase=()=>{setEditingPurchase(null);setPurchaseOpen(true)}
  const openEditPurchase=p=>{setEditingPurchase(p);setPurchaseOpen(true)}

  return <Stack spacing={3}>
    <Stack direction={{xs:'column',sm:'row'}} justifyContent="space-between" spacing={2} alignItems={{sm:'center'}}>
      <Box>
        <Typography variant="h4" fontWeight={800}>Inventario</Typography>
        <Typography color="text.secondary">Conteo simple de los productos que tenés disponibles hoy.</Typography>
      </Box>
      {role==='admin'&&<Stack direction="row" spacing={1} flexWrap="wrap">
        <Button variant="contained" onClick={()=>{setStockProduct(null);setStockOpen(true)}}>Actualizar stock</Button>
        <Button variant="text" onClick={()=>setAdvancedOpen(v=>!v)}>{advancedOpen?'Ocultar opciones avanzadas':'Opciones avanzadas'}</Button>
      </Stack>}
    </Stack>

    {error&&<Alert severity="error">{error}</Alert>}

    <Alert severity="info">
      Para corregir el inventario no necesitás registrar movimientos técnicos. Elegí un producto y escribí la cantidad física que tenés ahora; la app ajusta la diferencia por detrás.
    </Alert>

    <Card variant="outlined"><CardContent sx={{p:0}}>
      {rows.length===0?<Box p={3}><Typography color="text.secondary">No hay productos activos.</Typography></Box>:rows.map((p,i)=><Box key={p.id}>
        {i>0&&<Divider/>}
        <Stack direction={{xs:'column',sm:'row'}} justifyContent="space-between" alignItems={{sm:'center'}} spacing={2} p={2}>
          <Box>
            <Typography fontWeight={800}>{p.name}</Typography>
            <Typography variant="body2" color="text.secondary">Mínimo recomendado: {p.low_stock_threshold}</Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <Chip label={`${p.total} disponibles`} color={p.low?'warning':'default'} />
            <Chip label={p.low?'Stock bajo':'Stock OK'} size="small" color={p.low?'warning':'success'} variant="outlined"/>
            {role==='admin'&&<Button size="small" variant="outlined" onClick={()=>openStock(p)}>Actualizar cantidad</Button>}
          </Stack>
        </Stack>
      </Box>)}
    </CardContent></Card>

    {advancedOpen&&role==='admin'&&<Card variant="outlined"><CardContent>
      <Stack spacing={2}>
        <Box>
          <Typography fontWeight={800}>Opciones avanzadas</Typography>
          <Typography variant="body2" color="text.secondary">Compras e historial. No necesitás usar esto para hacer el conteo cotidiano.</Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button variant="outlined" startIcon={<AddIcon/>} onClick={openNewPurchase}>Registrar compra</Button>
        </Stack>
        <Tabs value={advancedTab} onChange={(_,v)=>setAdvancedTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab value="purchases" label="Compras"/>
          <Tab value="movements" label="Movimientos"/>
        </Tabs>

        {advancedTab==='purchases'&&<Box>
          {purchases.length===0?<Typography color="text.secondary">Todavía no hay compras.</Typography>:purchases.map((p,i)=>{
            const its=purchaseItems.filter(x=>x.purchase_id===p.id)
            return <Box key={p.id}>{i>0&&<Divider/>}<Stack direction={{xs:'column',sm:'row'}} justifyContent="space-between" spacing={1} py={2}>
              <Box>
                <Typography fontWeight={800}>{p.suppliers?.name||'Sin proveedor'}{p.invoice_number?` · ${p.invoice_number}`:''}</Typography>
                <Typography variant="body2" color="text.secondary">{fmt(p.purchase_date)} · {its.map(x=>`${x.products?.name} × ${x.quantity}`).join(', ')||'Sin detalle'}</Typography>
              </Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip size="small" label={money(p.total_amount,p.currency)}/>
                <Chip size="small" variant="outlined" label={p.status==='paid'?'Pagada':'Pendiente'}/>
                <Tooltip title="Editar compra"><IconButton size="small" onClick={()=>openEditPurchase(p)}><EditIcon fontSize="small"/></IconButton></Tooltip>
              </Stack>
            </Stack></Box>
          })}
        </Box>}

        {advancedTab==='movements'&&<Box>
          {movements.length===0?<Typography color="text.secondary">Sin movimientos todavía.</Typography>:movements.map((m,i)=><Box key={m.id}>
            {i>0&&<Divider/>}
            <Stack direction="row" justifyContent="space-between" spacing={2} py={2}>
              <Box>
                <Typography fontWeight={700}>{m.products?.name||'Producto'}</Typography>
                <Typography variant="caption" color="text.secondary">{movementLabel(m.movement_type)} · {fmt(m.created_at)}{m.notes?` · ${m.notes}`:''}</Typography>
              </Box>
              <Chip size="small" label={Number(m.quantity_units||0)}/>
            </Stack>
          </Box>)}
        </Box>}
      </Stack>
    </CardContent></Card>}

    <SimpleStockDialog
      open={stockOpen}
      onClose={()=>{setStockOpen(false);setStockProduct(null)}}
      onSaved={load}
      organization={organization}
      userId={userId}
      products={rows}
      selectedProduct={stockProduct}
    />
    <PurchaseDialog open={purchaseOpen} onClose={()=>{setPurchaseOpen(false);setEditingPurchase(null)}} onSaved={async()=>{await load();setAdvancedOpen(true);setAdvancedTab('purchases')}} organization={organization} userId={userId} products={products} suppliers={suppliers} onNewSupplier={()=>setSupplierOpen(true)} editingPurchase={editingPurchase} purchaseItems={purchaseItems}/>
    <SupplierDialog open={supplierOpen} onClose={()=>setSupplierOpen(false)} onSaved={load} organization={organization}/>
  </Stack>
}

function SimpleStockDialog({open,onClose,onSaved,organization,userId,products,selectedProduct}){
  const [productId,setProductId]=useState('')
  const [quantity,setQuantity]=useState('')
  const [notes,setNotes]=useState('')
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')

  useEffect(()=>{
    if(!open)return
    const p=selectedProduct||null
    setProductId(p?.id||'')
    setQuantity(p?String(p.total):'')
    setNotes('')
    setError('')
  },[open,selectedProduct])

  const product=products.find(p=>p.id===productId)
  const current=Number(product?.total||0)

  useEffect(()=>{
    if(productId&&!selectedProduct){
      const p=products.find(x=>x.id===productId)
      setQuantity(p?String(p.total):'')
    }
  },[productId,selectedProduct,products])

  const save=async()=>{
    const next=Number(quantity)
    if(!productId||!Number.isInteger(next)||next<0)return setError('Elegí un producto e ingresá una cantidad válida de 0 o más.')
    const delta=next-current
    if(delta===0){onClose();return}
    setSaving(true)
    setError('')
    const{error:e}=await supabase.rpc('adjust_inventory',{
      p_organization_id:organization.id,
      p_product_id:productId,
      p_adjustment:delta,
      p_reason:'Conteo físico',
      p_notes:notes||'Actualización manual de cantidad disponible',
      p_created_by:userId
    })
    if(e){
      console.error(e)
      setError(e.message?.includes('Not enough')?'No se pudo bajar el stock a esa cantidad. Revisá si hay unidades ya abiertas o utilizadas.':'No se pudo actualizar el inventario.')
      setSaving(false)
      return
    }
    await onSaved()
    setSaving(false)
    onClose()
  }

  return <Dialog open={open} onClose={saving?undefined:onClose} fullWidth maxWidth="xs">
    <DialogTitle>Actualizar stock</DialogTitle>
    <DialogContent><Stack spacing={2} mt={1}>
      {error&&<Alert severity="error">{error}</Alert>}
      <FormControl fullWidth>
        <InputLabel>Producto</InputLabel>
        <Select value={productId} label="Producto" onChange={e=>setProductId(e.target.value)} disabled={Boolean(selectedProduct)}>
          {products.map(p=><MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
        </Select>
      </FormControl>
      {product&&<Alert severity="info">Cantidad registrada actualmente: <strong>{current}</strong></Alert>}
      <TextField
        label="Cantidad física actual"
        type="number"
        value={quantity}
        onChange={e=>setQuantity(e.target.value)}
        inputProps={{min:0,step:1}}
        helperText="Escribí cuántas unidades tenés realmente hoy."
        autoFocus={Boolean(selectedProduct)}
      />
      <TextField label="Nota (opcional)" value={notes} onChange={e=>setNotes(e.target.value)} multiline minRows={2}/>
    </Stack></DialogContent>
    <DialogActions>
      <Button onClick={onClose} disabled={saving}>Cancelar</Button>
      <Button variant="contained" onClick={save} disabled={saving}>{saving?'Actualizando…':'Guardar cantidad'}</Button>
    </DialogActions>
  </Dialog>
}

function movementLabel(v){return({purchase_in:'Entrada por compra',adjustment:'Ajuste',discarded:'Salida / desperdicio',used:'Uso en procedimiento',opened:'Frasco abierto',depleted:'Agotado'}[v]||v)}
function PurchaseDialog({open,onClose,onSaved,organization,userId,products,suppliers,onNewSupplier,editingPurchase,purchaseItems}){const initial={supplier_id:'',invoice_number:'',purchase_date:today(),currency:'USD',due_date:'',notes:'',paid:true,reference:''};const[form,setForm]=useState(initial),[items,setItems]=useState([blankItem()]),[saving,setSaving]=useState(false),[error,setError]=useState('');const editing=Boolean(editingPurchase);useEffect(()=>{if(!open)return;setError('');if(editingPurchase){setForm({supplier_id:editingPurchase.supplier_id||'',invoice_number:editingPurchase.invoice_number||'',purchase_date:editingPurchase.purchase_date||today(),currency:editingPurchase.currency||'USD',due_date:editingPurchase.due_date||'',notes:editingPurchase.notes||'',paid:editingPurchase.status==='paid',reference:''});const existing=purchaseItems.filter(x=>x.purchase_id===editingPurchase.id).map(x=>({product_id:x.product_id,quantity:String(x.quantity),unit_cost:String(x.unit_cost),expiry_date:x.expiry_date||''}));setItems(existing.length?existing:[blankItem()])}else{setForm(initial);setItems([blankItem()])}},[open,editingPurchase,purchaseItems]);const fx=Number(organization.default_fx_crc_per_usd||1);const suggestedCost=(productId,currency)=>{const p=products.find(x=>x.id===productId);if(!p)return'';const usd=Number(p.current_cost_usd||0);return currency==='CRC'?String(Math.round(usd*fx*100)/100):String(usd)};const setItem=(i,k,v)=>setItems(a=>a.map((x,n)=>n===i?{...x,[k]:v}:x));const selectProduct=(i,id)=>setItems(a=>a.map((x,n)=>n===i?{...x,product_id:id,unit_cost:suggestedCost(id,form.currency)}:x));const changeCurrency=currency=>{setForm(f=>({...f,currency}));setItems(a=>a.map(x=>({...x,unit_cost:x.product_id?suggestedCost(x.product_id,currency):''})))};const total=items.reduce((s,x)=>s+Number(x.quantity||0)*Number(x.unit_cost||0),0);const save=async()=>{if(items.some(x=>!x.product_id||Number(x.quantity)<=0||Number(x.unit_cost)<0||x.unit_cost===''))return setError('Completá producto, cantidad y costo de cada línea.');setSaving(true);setError('');const payloadItems=items.map(x=>({product_id:x.product_id,quantity:Number(x.quantity),unit_cost:Number(x.unit_cost),expiry_date:x.expiry_date||null}));const args=editing?{p_organization_id:organization.id,p_purchase_id:editingPurchase.id,p_supplier_id:form.supplier_id||null,p_invoice_number:form.invoice_number||null,p_purchase_date:form.purchase_date,p_currency:form.currency,p_due_date:form.due_date||null,p_notes:form.notes||null,p_actor:userId,p_items:payloadItems}:{p_organization_id:organization.id,p_supplier_id:form.supplier_id||null,p_invoice_number:form.invoice_number||null,p_purchase_date:form.purchase_date,p_currency:form.currency,p_due_date:form.due_date||null,p_notes:form.notes||null,p_created_by:userId,p_paid:form.paid,p_external_reference:form.reference||null,p_items:payloadItems};const{error:e}=await supabase.rpc(editing?'update_inventory_purchase':'register_inventory_purchase',args);if(e){console.error(e);const msg=e.message||'';setError(msg.includes('already used')?'Esta compra ya tiene inventario utilizado o abierto. Para proteger el historial no se pueden cambiar sus productos/cantidades; usá un ajuste trazable.':'No se pudo guardar la compra.');setSaving(false);return}await onSaved();setSaving(false);onClose()};return <Dialog open={open} onClose={saving?undefined:onClose} fullWidth maxWidth="md"><DialogTitle>{editing?'Editar compra':'Registrar compra de insumos'}</DialogTitle><DialogContent><Stack spacing={2} mt={1}>{error&&<Alert severity="error">{error}</Alert>}<Stack direction={{xs:'column',sm:'row'}} spacing={1}><FormControl fullWidth><InputLabel>Proveedor</InputLabel><Select value={form.supplier_id} label="Proveedor" onChange={e=>setForm({...form,supplier_id:e.target.value})}><MenuItem value="">Sin proveedor</MenuItem>{suppliers.map(s=><MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}</Select></FormControl><Button variant="outlined" onClick={onNewSupplier}>Nuevo proveedor</Button></Stack><Stack direction={{xs:'column',sm:'row'}} spacing={2}><TextField fullWidth label="Factura / referencia" value={form.invoice_number} onChange={e=>setForm({...form,invoice_number:e.target.value})}/><TextField fullWidth label="Fecha" type="date" value={form.purchase_date} onChange={e=>setForm({...form,purchase_date:e.target.value})} InputLabelProps={{shrink:true}}/><FormControl fullWidth><InputLabel>Moneda</InputLabel><Select value={form.currency} label="Moneda" onChange={e=>changeCurrency(e.target.value)}><MenuItem value="USD">USD</MenuItem><MenuItem value="CRC">CRC</MenuItem></Select></FormControl></Stack><Divider/><Typography fontWeight={800}>Productos</Typography>{items.map((x,i)=>{const p=products.find(p=>p.id===x.product_id);return <Stack key={i} direction={{xs:'column',md:'row'}} spacing={1} alignItems={{md:'center'}}><FormControl fullWidth><InputLabel>Producto</InputLabel><Select value={x.product_id} label="Producto" onChange={e=>selectProduct(i,e.target.value)}>{products.map(p=><MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}</Select></FormControl><TextField sx={{width:{md:110}}} label="Cantidad" type="number" value={x.quantity} onChange={e=>setItem(i,'quantity',e.target.value)} inputProps={{min:1,step:1}}/><TextField sx={{width:{md:180}}} label={`Costo/u ${form.currency}`} type="number" value={x.unit_cost} onChange={e=>setItem(i,'unit_cost',e.target.value)} helperText={p?`Actual: $${Number(p.current_cost_usd||0).toFixed(2)} USD`:''} inputProps={{min:0,step:.01}}/><TextField sx={{width:{md:180}}} label="Vence" type="date" value={x.expiry_date} onChange={e=>setItem(i,'expiry_date',e.target.value)} InputLabelProps={{shrink:true}}/><Tooltip title="Quitar línea"><span><IconButton color="error" disabled={items.length===1} onClick={()=>setItems(a=>a.filter((_,n)=>n!==i))}><DeleteOutlineIcon/></IconButton></span></Tooltip></Stack>})}<Button startIcon={<AddIcon/>} onClick={()=>setItems(a=>[...a,blankItem()])} sx={{alignSelf:'flex-start'}}>Agregar producto</Button><Alert severity="info">Al seleccionar un producto usamos su costo actual como sugerencia. Podés editarlo; si el costo real cambió, al guardar se actualiza el costo vigente y su historial.{form.currency==='CRC'?` Conversión de referencia: ₡${fx} / USD.`:''}</Alert><Divider/>{editing?<Alert severity="info">El estado de pago se administra desde Finanzas. Editar esta compra actualiza también el gasto asociado y, si ya estaba pagada, su movimiento de pago.</Alert>:<Stack direction={{xs:'column',sm:'row'}} spacing={2}><FormControlLabel control={<Checkbox checked={form.paid} onChange={e=>setForm({...form,paid:e.target.checked})}/>} label="Compra pagada"/><TextField fullWidth label="Vencimiento de pago (si queda pendiente)" type="date" value={form.due_date} onChange={e=>setForm({...form,due_date:e.target.value})} InputLabelProps={{shrink:true}} disabled={form.paid}/></Stack>}{editing&&form.paid===false&&<TextField fullWidth label="Vencimiento de pago" type="date" value={form.due_date} onChange={e=>setForm({...form,due_date:e.target.value})} InputLabelProps={{shrink:true}}/>}{!editing&&form.paid&&<TextField label="Referencia de pago (opcional)" value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})}/>}<TextField label="Notas" multiline minRows={2} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/><Typography fontWeight={800}>Total: {money(total,form.currency)}</Typography></Stack></DialogContent><DialogActions><Button onClick={onClose} disabled={saving}>Cancelar</Button><Button variant="contained" onClick={save} disabled={saving}>{saving?'Guardando…':editing?'Guardar cambios':'Registrar compra'}</Button></DialogActions></Dialog>}
function AdjustmentDialog({open,onClose,onSaved,organization,userId,products}){const[product,setProduct]=useState(''),[qty,setQty]=useState('1'),[direction,setDirection]=useState('in'),[reason,setReason]=useState('Stock inicial'),[notes,setNotes]=useState(''),[saving,setSaving]=useState(false),[error,setError]=useState('');useEffect(()=>{if(open){setProduct('');setQty('1');setDirection('in');setReason('Stock inicial');setNotes('');setError('')}},[open]);const save=async()=>{const n=Number(qty);if(!product||!Number.isInteger(n)||n<=0||!reason.trim())return setError('Seleccioná producto, cantidad y motivo.');setSaving(true);const{error:e}=await supabase.rpc('adjust_inventory',{p_organization_id:organization.id,p_product_id:product,p_adjustment:direction==='in'?n:-n,p_reason:reason.trim(),p_notes:notes||null,p_created_by:userId});if(e){console.error(e);setError(e.message?.includes('Not enough')?'No hay suficientes unidades disponibles para esa salida.':'No se pudo ajustar el inventario.');setSaving(false);return}await onSaved();setSaving(false);onClose()};return <Dialog open={open} onClose={saving?undefined:onClose} fullWidth maxWidth="sm"><DialogTitle>Ajuste manual de inventario</DialogTitle><DialogContent><Stack spacing={2} mt={1}>{error&&<Alert severity="error">{error}</Alert>}<FormControl><InputLabel>Producto</InputLabel><Select value={product} label="Producto" onChange={e=>setProduct(e.target.value)}>{products.map(p=><MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}</Select></FormControl><Stack direction="row" spacing={2}><FormControl fullWidth><InputLabel>Movimiento</InputLabel><Select value={direction} label="Movimiento" onChange={e=>setDirection(e.target.value)}><MenuItem value="in">Agregar stock</MenuItem><MenuItem value="out">Retirar / desperdicio</MenuItem></Select></FormControl><TextField fullWidth label="Cantidad" type="number" value={qty} onChange={e=>setQty(e.target.value)} inputProps={{min:1,step:1}}/></Stack><TextField label="Motivo" value={reason} onChange={e=>setReason(e.target.value)}/><TextField label="Notas" multiline minRows={2} value={notes} onChange={e=>setNotes(e.target.value)}/><Alert severity="warning">Usá ajustes solo para stock inicial, conteos físicos, pérdida, vencimiento o desperdicio. Las compras deben registrarse con “Registrar compra”.</Alert></Stack></DialogContent><DialogActions><Button onClick={onClose}>Cancelar</Button><Button variant="contained" onClick={save} disabled={saving}>{saving?'Guardando…':'Aplicar ajuste'}</Button></DialogActions></Dialog>}
function SupplierDialog({open,onClose,onSaved,organization}){const[name,setName]=useState(''),[phone,setPhone]=useState(''),[email,setEmail]=useState(''),[error,setError]=useState('');useEffect(()=>{if(open){setName('');setPhone('');setEmail('');setError('')}},[open]);const save=async()=>{if(!name.trim())return setError('El nombre es obligatorio.');const{error:e}=await supabase.from('suppliers').insert({organization_id:organization.id,name:name.trim(),phone:phone||null,email:email||null,active:true});if(e)return setError('No se pudo crear el proveedor.');await onSaved();onClose()};return <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs"><DialogTitle>Nuevo proveedor</DialogTitle><DialogContent><Stack spacing={2} mt={1}>{error&&<Alert severity="error">{error}</Alert>}<TextField label="Nombre" value={name} onChange={e=>setName(e.target.value)} autoFocus/><TextField label="Teléfono" value={phone} onChange={e=>setPhone(e.target.value)}/><TextField label="Correo" value={email} onChange={e=>setEmail(e.target.value)}/></Stack></DialogContent><DialogActions><Button onClick={onClose}>Cancelar</Button><Button variant="contained" onClick={save}>Guardar</Button></DialogActions></Dialog>}
