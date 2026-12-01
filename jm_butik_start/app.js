const products = [
 {id:1,name:"Płaszcz klasyczny",category:"Okrycia",price:249,image:"https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=85",desc:"Ponadczasowy płaszcz o eleganckim kroju. Idealny na chłodniejsze dni.",tag:"Bestseller",sizes:["S","M","L","XL"]},
 {id:2,name:"Sukienka midi",category:"Sukienki",price:169,image:"https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=900&q=85",desc:"Lekka sukienka midi, która sprawdzi się na co dzień i na wyjątkowe okazje.",tag:"Nowość",sizes:["S","M","L"]},
 {id:3,name:"Sweter z miękkiej dzianiny",category:"Bluzki",price:129,image:"https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=85",desc:"Miękki, wygodny sweter do ulubionych zestawów.",tag:"",sizes:["S","M","L","XL"]},
 {id:4,name:"Kurtka przejściowa",category:"Okrycia",price:219,image:"https://images.unsplash.com/photo-1548126032-079a0fb0099d?auto=format&fit=crop&w=900&q=85",desc:"Lekka kurtka na przejściową pogodę.",tag:"",sizes:["S","M","L"]},
 {id:5,name:"Sukienka w kwiaty",category:"Sukienki",price:159,image:"https://images.unsplash.com/photo-1612336307429-8a898d10e223?auto=format&fit=crop&w=900&q=85",desc:"Kobiecy fason z delikatnym wzorem.",tag:"",sizes:["S","M","L","XL"]},
 {id:6,name:"Torebka miejska",category:"Dodatki",price:139,image:"https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85",desc:"Praktyczna torebka, która dopełni codzienny zestaw.",tag:"",sizes:["Uniwersalny"]},
 {id:7,name:"Bluzka basic",category:"Bluzki",price:89,image:"https://images.unsplash.com/photo-1564257577-6a6b1f3a5a1d?auto=format&fit=crop&w=900&q=85",desc:"Prosta baza do wielu stylizacji.",tag:"",sizes:["S","M","L","XL"]},
 {id:8,name:"Marynarka oversize",category:"Okrycia",price:199,image:"https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85",desc:"Nowoczesna marynarka o swobodnym kroju.",tag:"",sizes:["S","M","L"]},
 {id:9,name:"Apaszka satynowa",category:"Dodatki",price:49,image:"https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=900&q=85",desc:"Delikatny dodatek do codziennych i eleganckich stylizacji.",tag:"",sizes:["Uniwersalny"]}
];
let cart = JSON.parse(localStorage.getItem("jm-cart")||"[]");
let activeCategory="Wszystkie";
const $=s=>document.querySelector(s);
const money=n=>n.toLocaleString("pl-PL",{style:"currency",currency:"PLN"});
function renderProducts(){
 const term=$("#search").value.toLowerCase();
 const shown=products.filter(p=>(activeCategory==="Wszystkie"||p.category===activeCategory)&&(p.name.toLowerCase().includes(term)||p.category.toLowerCase().includes(term)));
 $("#products").innerHTML=shown.map(p=>`<article class="product-card"><div class="product-image" data-detail="${p.id}"><img src="${p.image}" alt="${p.name}" loading="lazy">${p.tag?`<span class="tag">${p.tag}</span>`:""}<button class="quick-add" data-add="${p.id}">Dodaj do koszyka +</button></div><div class="product-info"><h3>${p.name}</h3><p>${money(p.price)}</p></div></article>`).join("")||"<p>Nie znaleziono produktów.</p>";
}
function saveCart(){localStorage.setItem("jm-cart",JSON.stringify(cart));renderCart()}
function addToCart(id,size){const p=products.find(x=>x.id===id);const key=`${id}-${size||p.sizes[0]}`;const found=cart.find(x=>x.key===key);if(found)found.qty++;else cart.push({key,id,size:size||p.sizes[0],qty:1});saveCart();openCart()}
function renderCart(){
 $("#cartCount").textContent=cart.reduce((a,x)=>a+x.qty,0);
 $("#cartItems").innerHTML=cart.length?cart.map(x=>{const p=products.find(y=>y.id===x.id);return `<div class="cart-line"><img src="${p.image}" alt=""><div><h4>${p.name}</h4><p>${money(p.price)} · ${x.size}</p><div class="qty"><button data-qty="${x.key}" data-delta="-1">−</button><span>${x.qty}</span><button data-qty="${x.key}" data-delta="1">+</button></div></div><button class="remove" data-remove="${x.key}">Usuń</button></div>`}).join(""):'<p class="empty">Twój koszyk jest pusty.</p>';
 $("#cartTotal").textContent=money(cart.reduce((a,x)=>a+products.find(p=>p.id===x.id).price*x.qty,0));
 $("#checkoutButton").disabled=!cart.length;
}
function openCart(){$("#cartDrawer").classList.add("open");$("#overlay").classList.add("show")}
function closeCart(){$("#cartDrawer").classList.remove("open");$("#overlay").classList.remove("show")}
function showDetail(id){const p=products.find(x=>x.id===id);$("#productDetail").innerHTML=`<div class="detail-layout"><img src="${p.image}" alt="${p.name}"><div><p class="eyebrow">${p.category}</p><h2>${p.name}</h2><p>${p.desc}</p><div class="detail-price">${money(p.price)}</div><label for="sizeSelect">Wybierz rozmiar</label><select class="size-select" id="sizeSelect">${p.sizes.map(s=>`<option>${s}</option>`).join("")}</select><button class="primary full" id="detailAdd">Dodaj do koszyka</button></div></div>`;$("#productDialog").showModal();$("#detailAdd").onclick=()=>{addToCart(id,$("#sizeSelect").value);$("#productDialog").close()}}
$("#products").addEventListener("click",e=>{const add=e.target.closest("[data-add]");const detail=e.target.closest("[data-detail]");if(add){e.stopPropagation();addToCart(Number(add.dataset.add))}else if(detail)showDetail(Number(detail.dataset.detail))});
$("#filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;activeCategory=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderProducts()});
document.querySelectorAll(".nav [data-filter]").forEach(a=>a.addEventListener("click",()=>{activeCategory=a.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x.dataset.filter===activeCategory));renderProducts()}));
$("#search").addEventListener("input",renderProducts);
$("#openCart").onclick=openCart;$("#closeCart").onclick=closeCart;$("#overlay").onclick=closeCart;
$("#closeProduct").onclick=()=>$("#productDialog").close();$("#closeCheckout").onclick=()=>$("#checkoutDialog").close();
$("#cartItems").addEventListener("click",e=>{const q=e.target.closest("[data-qty]"),r=e.target.closest("[data-remove]");if(q){const x=cart.find(c=>c.key===q.dataset.qty);x.qty+=Number(q.dataset.delta);if(x.qty<=0)cart=cart.filter(c=>c!==x);saveCart()}if(r){cart=cart.filter(c=>c.key!==r.dataset.remove);saveCart()}});
$("#checkoutButton").onclick=()=>{closeCart();$("#checkoutDialog").showModal()};
$("#checkoutForm").addEventListener("submit",e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());const orderNo="JM-"+Math.floor(100000+Math.random()*900000);$("#successText").textContent=`Utworzono przykładowe zamówienie ${orderNo}. To wyłącznie demonstracja — dane nie zostały wysłane ani zapisane.`;$("#checkoutDialog").close();$("#successDialog").showModal();cart=[];saveCart();e.target.reset()});
$("#finishOrder").onclick=()=>$("#successDialog").close();
$("#mobileMenu").onclick=()=>$("#nav").classList.toggle("open");
$("#year").textContent=new Date().getFullYear();
renderProducts();renderCart();

// Kafelki kategorii na stronie głównej
document.querySelectorAll("[data-category-link]").forEach(tile=>tile.addEventListener("click",()=>{
 activeCategory=tile.dataset.categoryLink;
 document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x.dataset.filter===activeCategory));
 renderProducts();
}));
