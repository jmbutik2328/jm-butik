const DEMO_PRODUCTS = [
 {id:'demo-1',name:'Płaszcz klasyczny',category:'Okrycia',price:249,image:'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=85',desc:'Ponadczasowy płaszcz o eleganckim kroju. Idealny na chłodniejsze dni.',tag:'Bestseller',sizes:['S','M','L','XL']},
 {id:'demo-2',name:'Sukienka midi',category:'Sukienki',price:169,image:'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=85',desc:'Lekka sukienka midi, która sprawdzi się na co dzień i na wyjątkowe okazje.',tag:'Nowość',sizes:['S','M','L']},
 {id:'demo-3',name:'Sweter z miękkiej dzianiny',category:'Bluzki',price:129,image:'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=85',desc:'Miękki, wygodny sweter do ulubionych zestawów.',sizes:['S','M','L','XL']},
 {id:'demo-4',name:'Kurtka przejściowa',category:'Okrycia',price:219,image:'https://images.unsplash.com/photo-1548126032-079a0fb0099d?auto=format&fit=crop&w=900&q=85',desc:'Lekka kurtka na przejściową pogodę.',sizes:['S','M','L']},
 {id:'demo-5',name:'Sukienka w kwiaty',category:'Sukienki',price:159,image:'https://images.unsplash.com/photo-1612336307429-8a898d10e223?auto=format&fit=crop&w=900&q=85',desc:'Kobiecy fason z delikatnym wzorem.',sizes:['S','M','L','XL']},
 {id:'demo-6',name:'Torebka miejska',category:'Dodatki',price:139,image:'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85',desc:'Praktyczna torebka, która dopełni codzienny zestaw.',sizes:['Uniwersalny']},
 {id:'demo-7',name:'Bluzka basic',category:'Bluzki',price:89,image:'https://images.unsplash.com/photo-1564257577-6a6b1f3a5a1d?auto=format&fit=crop&w=900&q=85',desc:'Prosta baza do wielu stylizacji.',sizes:['S','M','L','XL']},
 {id:'demo-8',name:'Marynarka oversize',category:'Okrycia',price:199,image:'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85',desc:'Nowoczesna marynarka o swobodnym kroju.',sizes:['S','M','L']},
 {id:'demo-9',name:'Apaszka satynowa',category:'Dodatki',price:49,image:'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=900&q=85',desc:'Delikatny dodatek do codziennych i eleganckich stylizacji.',sizes:['Uniwersalny']}
];
let products=[...DEMO_PRODUCTS], cart=JSON.parse(localStorage.getItem('jm-cart')||'[]'), activeCategory='Wszystkie';
const $=s=>document.querySelector(s), money=n=>Number(n||0).toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mapProduct(p){return {id:p.id,name:p.name,category:p.category||'Dodatki',price:Number(p.price||0),image:p.image_url||p.image||'',desc:p.description||p.desc||'',tag:p.tag||'',sizes:(Array.isArray(p.sizes)?p.sizes:String(p.sizes||'').split(',').map(x=>x.trim()).filter(Boolean)).filter(Boolean).length?(Array.isArray(p.sizes)?p.sizes:String(p.sizes||'').split(',').map(x=>x.trim()).filter(Boolean)):['Uniwersalny']}}
async function loadProducts(){
 try{
  if(!window.supabase||!window.JM_SUPABASE_URL||!window.JM_SUPABASE_PUBLISHABLE_KEY) throw new Error('Brak konfiguracji Supabase');
  const client=window.supabase.createClient(window.JM_SUPABASE_URL,window.JM_SUPABASE_PUBLISHABLE_KEY);
  const {data,error}=await client.from('producs').select('id,name,description,price,image_url,category,stock,sizes').order('name');
  if(error) throw error;
  products=data&&data.length?data.map(mapProduct):[...DEMO_PRODUCTS];
  window.JM_PRODUCTS_SOURCE=data&&data.length?'supabase':'demo';
 }catch(err){console.warn('Nie udało się pobrać produktów z Supabase:',err.message);products=[...DEMO_PRODUCTS];window.JM_PRODUCTS_SOURCE='demo';}
 renderProducts();renderCart();
}
function renderProducts(){const term=$('#search').value.toLowerCase();const shown=products.filter(p=>(activeCategory==='Wszystkie'||p.category===activeCategory)&&(p.name.toLowerCase().includes(term)||p.category.toLowerCase().includes(term)));$('#products').innerHTML=shown.map(p=>`<article class="product-card"><div class="product-image" data-detail="${esc(p.id)}"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">${p.tag?`<span class="tag">${esc(p.tag)}</span>`:''}<button class="quick-add" data-add="${esc(p.id)}">Dodaj do koszyka +</button></div><div class="product-info"><h3>${esc(p.name)}</h3><p>${money(p.price)}</p></div></article>`).join('')||'<p>Nie znaleziono produktów.</p>';}
function saveCart(){localStorage.setItem('jm-cart',JSON.stringify(cart));renderCart()}
function addToCart(id,size){const p=products.find(x=>String(x.id)===String(id));if(!p)return;const chosen=size||(p.sizes&&p.sizes[0])||'Uniwersalny';const key=`${id}-${chosen}`;const found=cart.find(x=>x.key===key);if(found)found.qty++;else cart.push({key,id:String(id),size:chosen,qty:1});saveCart();openCart()}
function renderCart(){$('#cartCount').textContent=cart.reduce((a,x)=>a+x.qty,0);$('#cartItems').innerHTML=cart.length?cart.map(x=>{const p=products.find(y=>String(y.id)===String(x.id));if(!p)return '';return `<div class="cart-line"><img src="${esc(p.image)}" alt=""><div><h4>${esc(p.name)}</h4><p>${money(p.price)} · ${esc(x.size)}</p><div class="qty"><button data-qty="${esc(x.key)}" data-delta="-1">−</button><span>${x.qty}</span><button data-qty="${esc(x.key)}" data-delta="1">+</button></div></div><button class="remove" data-remove="${esc(x.key)}">Usuń</button></div>`}).join(''):'<p class="empty">Twój koszyk jest pusty.</p>';const total=cart.reduce((a,x)=>a+(products.find(p=>String(p.id)===String(x.id))?.price||0)*x.qty,0);$('#cartTotal').textContent=money(total);$('#checkoutButton').disabled=!cart.length;}
function openCart(){$('#cartDrawer').classList.add('open');$('#overlay').classList.add('show')}
function closeCart(){$('#cartDrawer').classList.remove('open');$('#overlay').classList.remove('show')}
function showDetail(id){const p=products.find(x=>String(x.id)===String(id));if(!p)return;const sizes=p.sizes?.length?p.sizes:['Uniwersalny'];$('#productDetail').innerHTML=`<div class="detail-layout"><img src="${esc(p.image)}" alt="${esc(p.name)}"><div><p class="eyebrow">${esc(p.category)}</p><h2>${esc(p.name)}</h2><p>${esc(p.desc)}</p><div class="detail-price">${money(p.price)}</div><label for="sizeSelect">Wybierz rozmiar</label><select class="size-select" id="sizeSelect">${sizes.map(s=>`<option>${esc(s)}</option>`).join('')}</select><button class="primary full" id="detailAdd">Dodaj do koszyka</button></div></div>`;$('#productDialog').showModal();$('#detailAdd').onclick=()=>{addToCart(id,$('#sizeSelect').value);$('#productDialog').close()}}
$('#products').addEventListener('click',e=>{const add=e.target.closest('[data-add]'),detail=e.target.closest('[data-detail]');if(add){e.stopPropagation();addToCart(add.dataset.add)}else if(detail)showDetail(detail.dataset.detail)});
$('#filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;activeCategory=b.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));renderProducts()});
document.querySelectorAll('.nav [data-filter]').forEach(a=>a.addEventListener('click',()=>{activeCategory=a.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x.dataset.filter===activeCategory));renderProducts()}));
$('#search').addEventListener('input',renderProducts);$('#openCart').onclick=openCart;$('#closeCart').onclick=closeCart;$('#overlay').onclick=closeCart;$('#closeProduct').onclick=()=>$('#productDialog').close();$('#closeCheckout').onclick=()=>$('#checkoutDialog').close();
$('#cartItems').addEventListener('click',e=>{const q=e.target.closest('[data-qty]'),r=e.target.closest('[data-remove]');if(q){const x=cart.find(c=>c.key===q.dataset.qty);if(x){x.qty+=Number(q.dataset.delta);if(x.qty<=0)cart=cart.filter(c=>c!==x);saveCart()}}if(r){cart=cart.filter(c=>c.key!==r.dataset.remove);saveCart()}});

$('#checkoutButton').onclick=()=>{closeCart();$('#checkoutDialog').showModal()};
$('#checkoutForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const button=e.submitter;
  button.disabled=true;
  button.textContent='Wysyłanie...';
  try{
    const form=Object.fromEntries(new FormData(e.target).entries());
    const items=cart.map(x=>{
      const p=products.find(y=>String(y.id)===String(x.id));
      return {id:String(x.id),name:p?.name||'Produkt',price:Number(p?.price||0),size:x.size,quantity:x.qty};
    });
    const total=items.reduce((sum,x)=>sum+x.price*x.quantity,0);
    const response=await fetch('https://lzzniijivvnhlpbycyij.supabase.co/functions/v1/create-order',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...form,items,total})
    });
    const result=await response.json();
    if(!response.ok||!result.success) throw new Error(result.error||'Nie udało się wysłać zamówienia');
    $('#successText').textContent=`Zamówienie testowe nr ${result.order.id} zostało zapisane.`;
    $('#checkoutDialog').close();
    $('#successDialog').showModal();
    cart=[];
    saveCart();
    e.target.reset();
  }catch(err){
    alert('Błąd składania zamówienia: '+err.message);
  }finally{
    button.disabled=false;
    button.textContent='Złóż testowe zamówienie';
  }
});
$('#finishOrder').onclick=()=>$('#successDialog').close();
$('#mobileMenu').onclick=()=>$('#nav').classList.toggle('open');
$('#year').textContent=new Date().getFullYear();

document.querySelectorAll('[data-category-link]').forEach(tile=>tile.addEventListener('click',()=>{activeCategory=tile.dataset.categoryLink;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x.dataset.filter===activeCategory));renderProducts()}));
renderProducts();renderCart();loadProducts();
