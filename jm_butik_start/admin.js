const $=s=>document.querySelector(s);
const money=n=>Number(n||0).toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
const stamp=()=>new Date().toLocaleString('pl-PL');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const client=window.supabase.createClient(window.JM_SUPABASE_URL,window.JM_SUPABASE_PUBLISHABLE_KEY);
let products=[],orders=JSON.parse(localStorage.getItem('jm_orders')||'[]'),history=JSON.parse(localStorage.getItem('jm_history')||'[]');
const saveLocal=()=>{localStorage.setItem('jm_orders',JSON.stringify(orders));localStorage.setItem('jm_history',JSON.stringify(history))};
function log(action,detail){history.unshift({action,detail,date:stamp()});saveLocal()}
function showLogin(message=''){ $('#loginGate').hidden=false;$('#adminApp').hidden=true;$('#loginMessage').textContent=message;$('#adminState').textContent='WYMAGANE LOGOWANIE'; }
function showAdmin(){ $('#loginGate').hidden=true;$('#adminApp').hidden=false;$('#adminState').textContent='POŁĄCZONO Z BAZĄ';render(); }
async function loadProducts(){const {data,error}=await client.from('producs').select('id,name,description,price,image_url,category,stock,sizes');if(error){console.error(error);alert('Nie udało się pobrać produktów: '+error.message);return;}products=data||[];render()}
function tab(name){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('shown',x.id===name));document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));render()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>tab(b.dataset.go));
function table(list,editable=false){if(!list.length)return '<div class="empty">Brak zamówień. Obsługa zamówień zostanie podłączona w kolejnym etapie.</div>';return `<table><thead><tr><th>NUMER</th><th>KLIENT</th><th>DATA</th><th>KWOTA</th><th>STATUS</th>${editable?'<th>Zmień status</th>':''}</tr></thead><tbody>${list.map(o=>`<tr><td>#${esc(o.id)}</td><td>${esc(o.customer||'Klient')}</td><td>${esc(o.date||'—')}</td><td>${money(o.total)}</td><td><span class="pill">${esc(o.status||'Nowe')}</span></td>${editable?`<td><select onchange="statusOrder('${esc(o.id)}',this.value)">${['Nowe','W realizacji','Wysłane','Zakończone','Anulowane'].map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}</select></td>`:''}</tr>`).join('')}</tbody></table>`}
function render(){if($('#adminApp').hidden)return;$('#statProducts').textContent=products.length;$('#statNew').textContent=orders.filter(o=>o.status==='Nowe').length;$('#statValue').textContent=money(orders.reduce((a,o)=>a+Number(o.total||0),0));$('#recentOrders').innerHTML=table(orders.slice(0,5));$('#productList').innerHTML=products.length?products.map(p=>`<div class="productrow"><img src="${esc(p.image_url||'')}" onerror="this.style.visibility='hidden'"><div class="grow"><b>${esc(p.name)}</b><small>${esc(p.category)} · ${esc(p.sizes||'Uniwersalny')} · Stan: ${Number(p.stock||0)}</small></div><strong>${money(p.price)}</strong><div class="rowactions"><button onclick="editProduct('${p.id}')">Edytuj</button><button onclick="deleteProduct('${p.id}')">Usuń</button></div></div>`).join(''):'<div class="empty">Nie ma jeszcze produktów. Kliknij „Dodaj produkt”.</div>';const f=$('#orderFilter')?.value||'all';$('#orderList').innerHTML=table(orders.filter(o=>f==='all'||o.status===f),true);$('#historyList').innerHTML=history.length?history.map(h=>`<div class="productrow"><div class="grow"><b>${esc(h.action)}</b><small>${esc(h.detail)}</small></div><small>${esc(h.date)}</small></div>`).join(''):'<div class="empty">Historia jest na razie pusta.</div>'}
$('#loginForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const {error}=await client.auth.signInWithPassword({email:f.elements.email.value,password:f.elements.password.value});if(error){$('#loginMessage').textContent='Nie udało się zalogować. Sprawdź e-mail i hasło.';return;}f.reset();showAdmin();await loadProducts()};
$('#logoutButton').onclick=async()=>{await client.auth.signOut();showLogin()};
client.auth.onAuthStateChange((_event,session)=>{if(session){showAdmin();loadProducts()}else showLogin()});
$('#newProduct').onclick=()=>openProduct();$('#productSearch').oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('.productrow').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(q)?'flex':'none')};$('#orderFilter').onchange=render;
function openProduct(p={}){$('#productForm').reset();$('#productForm').elements.id.value=p.id||'';$('#productForm').elements.name.value=p.name||'';$('#productForm').elements.price.value=p.price??'';$('#productForm').elements.category.value=p.category||'Sukienki';$('#productForm').elements.sizes.value=p.sizes||'';$('#productForm').elements.description.value=p.description||'';$('#productForm').elements.stock.value=p.stock??0;$('#modalTitle').textContent=p.id?'Edytuj produkt':'Dodaj produkt';$('#productModal').showModal()}
window.editProduct=id=>openProduct(products.find(p=>p.id===id));
window.deleteProduct=async id=>{const p=products.find(x=>x.id===id);if(!p||!confirm('Usunąć produkt '+p.name+'?'))return;const {error}=await client.from('producs').delete().eq('id',id);if(error){alert('Nie udało się usunąć produktu: '+error.message);return;}log('Usunięto produkt',p.name);await loadProducts()};
window.statusOrder=(id,status)=>{const o=orders.find(x=>String(x.id)===String(id));if(o){o.status=status;log('Zmieniono status zamówienia','#'+id+' → '+status);render()}};
async function uploadImage(file) {
  if (!file) throw new Error('Nie wybrano zdjęcia.');

  if (!file.type.startsWith('image/')) {
    throw new Error('Wybrany plik nie jest zdjęciem.');
  }

  const { data: sessionData, error: sessionError } =
    await client.auth.getSession();

  if (sessionError) throw sessionError;

  if (!sessionData.session) {
    throw new Error('Sesja administratora wygasła. Zaloguj się ponownie.');
  }

  const { error: refreshError } = await client.auth.refreshSession();

  if (refreshError) throw refreshError;

  const ext = (file.name.split('.').pop() || 'jpg')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const path = `${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await client.storage
    .from('produkty-zdjecia')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'image/jpeg'
    });

  if (uploadError) {
    throw new Error('Błąd przesyłania zdjęcia: ' + uploadError.message);
  }

  const { data } = client.storage
    .from('produkty-zdjecia')
    .getPublicUrl(path);

  return data.publicUrl;
}
$('#productForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,fd=new FormData(f),id=fd.get('id'),old=products.find(p=>p.id===id);const button=f.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Zapisywanie…';try{let image_url=old?.image_url||'';const file=f.elements.image.files[0];if(file)image_url=await uploadImage(file);const row={name:String(fd.get('name')).trim(),description:String(fd.get('description')||''),price:Number(fd.get('price')),image_url,category:String(fd.get('category')),stock:Number(fd.get('stock')||0),sizes:String(fd.get('sizes')||'').trim()};let result;if(id)result=await client.from('producs').update(row).eq('id',id);else result=await client.from('producs').insert(row);if(result.error)throw result.error;log(id?'Edytowano produkt':'Dodano produkt',row.name);$('#productModal').close();await loadProducts()}catch(err){alert('Nie udało się zapisać produktu: '+err.message)}finally{button.disabled=false;button.textContent='Zapisz produkt'}};
$('#closeModal').onclick=$('#cancelModal').onclick=()=>$('#productModal').close();$('#clearHistory').onclick=()=>{if(confirm('Wyczyścić historię działań na tym urządzeniu?')){history=[];saveLocal();render()}};
(async()=>{const {data:{session}}=await client.auth.getSession();if(session){showAdmin();await loadProducts()}else showLogin()})();
