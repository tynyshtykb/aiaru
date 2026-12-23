(function(){
'use strict';
var app=document.getElementById('app');
var subjects=null,user=null;
var LOCK=window.AIARU_LOCK;
var LET='АБВГД';
var store={
  get:function(k,d){try{var v=localStorage.getItem('aiaru.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set:function(k,v){try{localStorage.setItem('aiaru.'+k,JSON.stringify(v))}catch(e){}}
};

/* theme */
var root=document.documentElement;
var theme=store.get('theme',matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');
function applyTheme(){root.setAttribute('data-theme',theme)}
applyTheme();
document.getElementById('theme').onclick=function(){theme=theme==='dark'?'light':'dark';store.set('theme',theme);applyTheme()};
document.getElementById('home-link').onclick=function(e){e.preventDefault();if(!subjects)return;if(!state||state.done)home();else leave()};
var logoutBtn=document.getElementById('logout');
logoutBtn.onclick=logout;

function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
function h(tag,attrs,kids){
  var e=document.createElement(tag);
  for(var k in attrs||{}){
    if(k==='class')e.className=attrs[k];
    else if(k==='text')e.textContent=attrs[k];
    else if(k.slice(0,2)==='on')e[k]=attrs[k];
    else e.setAttribute(k,attrs[k]);
  }
  (kids||[]).forEach(function(c){if(c!=null)e.appendChild(typeof c==='string'?document.createTextNode(c):c)});
  return e;
}
function show(node){app.innerHTML='';app.appendChild(node);window.scrollTo(0,0);app.focus({preventScroll:true})}

var state=null;

/* ---------- home ---------- */
function home(){
  state=null;
  var best=store.get('best.'+user,{});
  var wrap=h('div',{},[
    h('h1',{text:'Емтиханға дайындал'}),
    h('p',{class:'hint',text:'Аккаунт №'+user}),
    h('p',{class:'lead',text:'Сұрақтар мен жауап нұсқалары әр рет араласады, сондықтан жауапты жаттап алу мүмкін емес. Пәнді таңда.'}),
    h('div',{class:'grid'},subjects.map(function(s){
      var b=best[s.id];
      return h('button',{class:'card subject',onclick:function(){setup(s)}},[
        h('span',{},[h('b',{text:s.title}),h('small',{text:b!=null?'Үздік нәтиже: '+b+'%':'Әлі тапсырылмаған'})]),
        h('span',{class:'pill',text:s.questions.length+' сұрақ'})
      ]);
    }))
  ]);
  show(wrap);
}

/* ---------- setup ---------- */
function setup(s){
  var total=s.questions.length;
  var counts=[20,50,100].filter(function(n){return n<total}).concat([total]);
  var prev=store.get('prefs',{count:counts[0],mode:'practice'});
  function seg(name,items,sel){
    return h('div',{class:'seg'},items.map(function(it,i){
      var id=name+i;
      var inp=h('input',{type:'radio',name:name,id:id,value:it[0]});
      if(String(it[0])===String(sel))inp.checked=true;
      return h('span',{},[inp,h('label',{for:id,text:it[1]})]);
    }));
  }
  var cnt=seg('count',counts.map(function(n){return [n,n===total?'Барлығы ('+n+')':String(n)]}),prev.count);
  var mode=seg('mode',[['practice','Жаттығу'],['exam','Емтихан']],prev.mode);
  var hint=h('p',{class:'hint'});
  function upd(){hint.textContent=getv('mode')==='practice'?'Жауап бергеннен кейін дұрыс жауап бірден көрсетіледі.':'Нәтиже мен қателер тест соңында ғана көрсетіледі.'}
  function getv(n){var c=app.querySelector('input[name='+n+']:checked');return c?c.value:null}
  var wrap=h('div',{},[
    h('button',{class:'btn sec',onclick:home,text:'← Артқа'}),
    h('h1',{text:s.title}),
    h('p',{class:'lead',text:'Барлығы '+total+' сұрақ. Әр бастаған сайын кездейсоқ іріктеледі.'}),
    h('div',{class:'card'},[
      h('div',{class:'field'},[h('span',{text:'Сұрақ саны'}),cnt]),
      h('div',{class:'field'},[h('span',{text:'Режим'}),mode,hint]),
      h('button',{class:'btn',text:'Бастау',onclick:function(){
        var c=+getv('count'),m=getv('mode');store.set('prefs',{count:c,mode:m});start(s,c,m);
      }})
    ])
  ]);
  show(wrap);
  wrap.addEventListener('change',upd);upd();
}

/* ---------- quiz ---------- */
function start(s,count,mode){
  var picked=shuffle(s.questions).slice(0,count).map(function(q){
    var order=shuffle(q.o.map(function(_,i){return i}));
    return {q:q.q,opts:order.map(function(i){return q.o[i]}),right:order.indexOf(0),chosen:null};
  });
  state={s:s,mode:mode,items:picked,i:0,done:false};
  render();
}

function render(){
  var st=state,it=st.items[st.i],n=st.items.length;
  var locked=st.mode==='practice'&&it.chosen!=null;
  var list=h('div',{class:'opts',role:'group','aria-label':'Жауап нұсқалары'});
  it.opts.forEach(function(text,idx){
    var cls='opt';
    if(locked){if(idx===it.right)cls+=' ok';else if(idx===it.chosen)cls+=' bad'}
    else if(it.chosen===idx)cls+=' sel';
    var b=h('button',{class:cls,type:'button',onclick:function(){pick(idx)}},[h('span',{class:'k',text:LET[idx]}),h('span',{text:text})]);
    if(locked)b.disabled=true;
    list.appendChild(b);
  });
  var answered=st.items.filter(function(x){return x.chosen!=null}).length;
  var last=st.i===n-1;
  var nav=h('div',{class:'row between',style:'margin-top:22px'},[
    h('button',{class:'btn sec',text:'← Алдыңғы',onclick:function(){go(-1)}}),
    last
      ?h('button',{class:'btn',text:'Аяқтау',onclick:finish})
      :h('button',{class:'btn',text:'Келесі →',onclick:function(){go(1)}})
  ]);
  if(st.i===0)nav.firstChild.disabled=true;
  var wrap=h('div',{},[
    h('div',{class:'meta'},[h('span',{text:st.s.title+' · '+(st.mode==='practice'?'жаттығу':'емтихан')}),h('span',{class:'row',style:'gap:12px'},[h('span',{text:(st.i+1)+' / '+n}),h('button',{class:'exit',type:'button',text:'✕ Шығу',onclick:leave})])]),
    h('div',{class:'bar'},[h('i',{style:'width:'+((st.i+1)/n*100)+'%'})]),
    h('div',{class:'card'},[h('div',{class:'q',text:(st.i+1)+'. '+it.q}),list]),
    nav,
    h('p',{class:'hint',text:'Жауап берілді: '+answered+' / '+n})
  ]);
  show(wrap);
}
function leave(){
  var answered=state.items.filter(function(x){return x.chosen!=null}).length;
  if(answered&&!confirm('Тесттен шығасыз ба? Нәтиже сақталмайды.'))return;
  home();
}
function pick(idx){
  var it=state.items[state.i];
  if(state.mode==='practice'&&it.chosen!=null)return;
  it.chosen=idx;render();
}
function go(d){state.i+=d;render()}

function finish(){
  var st=state,un=st.items.filter(function(x){return x.chosen==null}).length;
  if(un&&!confirm('Жауап берілмеген сұрақ: '+un+'. Бәрібір аяқтайсыз ба?'))return;
  st.done=true;
  var ok=st.items.filter(function(x){return x.chosen===x.right}).length;
  var n=st.items.length,pct=Math.round(ok/n*100);
  var best=store.get('best.'+user,{});
  if(best[st.s.id]==null||pct>best[st.s.id]){best[st.s.id]=pct;store.set('best.'+user,best)}
  var wrong=st.items.filter(function(x){return x.chosen!==x.right});
  var review=h('div',{class:'card'},wrong.length?wrong.map(function(x,i){
    return h('div',{class:'rev'},[
      h('p',{text:x.q}),
      h('div',{class:'a you',text:'Сіздің жауабыңыз: '+(x.chosen==null?'жауап берілмеген':x.opts[x.chosen])}),
      h('div',{class:'a right',text:'Дұрыс жауап: '+x.opts[x.right]})
    ]);
  }):[h('p',{text:'Қате жоқ — тамаша нәтиже! 🎉'})]);
  var wrap=h('div',{},[
    h('h1',{text:'Нәтиже'}),
    h('div',{class:'card'},[
      h('div',{class:'score',text:pct+'%'}),
      h('div',{class:'stats'},[
        h('span',{class:'stat g',text:'Дұрыс: '+ok}),
        h('span',{class:'stat r',text:'Қате: '+(n-ok)}),
        h('span',{class:'stat',text:'Барлығы: '+n})
      ]),
      h('div',{class:'row'},[
        h('button',{class:'btn',text:'Қайта тапсыру',onclick:function(){start(st.s,n,st.mode)}}),
        wrong.length?h('button',{class:'btn sec',text:'Тек қателерді қайталау',onclick:function(){retryWrong(wrong)}}):null,
        h('button',{class:'btn sec',text:'Басты бет',onclick:home})
      ])
    ]),
    h('h2',{text:'Қателер талдауы',style:'margin:26px 0 12px'}),
    review
  ]);
  show(wrap);
}
function retryWrong(wrong){
  var items=shuffle(wrong).map(function(x){
    var order=shuffle(x.opts.map(function(_,i){return i}));
    return {q:x.q,opts:order.map(function(i){return x.opts[i]}),right:order.indexOf(x.right),chosen:null};
  });
  state={s:state.s,mode:'practice',items:items,i:0,done:false};
  render();
}

window.addEventListener('beforeunload',function(e){if(state&&!state.done&&state.items.some(function(x){return x.chosen!=null})){e.preventDefault();e.returnValue=''}});
/* ---------- login ---------- */
function bytes(s){return Uint8Array.from(atob(s),function(c){return c.charCodeAt(0)})}
function b64(a){return btoa(String.fromCharCode.apply(null,new Uint8Array(a)))}
function dec(key,iv,data){return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},key,bytes(data))}
function aes(raw){return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])}
function open_(raw,n){
  return aes(raw).then(function(k){return dec(k,LOCK.iv,LOCK.data)}).then(function(buf){
    subjects=JSON.parse(new TextDecoder().decode(buf)).subjects;
    user=n;logoutBtn.hidden=false;
    try{sessionStorage.setItem('aiaru.session',JSON.stringify({k:b64(raw),n:n}))}catch(e){}
    home();
  });
}
function unlock(code){
  var s=crypto.subtle;
  return s.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveKey']).then(function(base){
    return s.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:bytes(LOCK.salt),iterations:LOCK.iter},base,{name:'AES-GCM',length:256},false,['decrypt']);
  }).then(function(k){
    var i=0;
    function next(){
      var u=LOCK.users[i++];
      if(!u)return Promise.reject(new Error('code'));
      return dec(k,u.iv,u.k).then(function(raw){return open_(new Uint8Array(raw),u.n)},next);
    }
    return next();
  });
}
function login(){
  logoutBtn.hidden=true;
  var input=h('input',{id:'code',class:'code',type:'text',maxlength:'6',autocomplete:'off',autocapitalize:'characters',spellcheck:'false',placeholder:'••••••'});
  var msg=h('p',{class:'err',role:'alert'});
  var btn=h('button',{class:'btn',type:'submit',text:'Кіру'});
  var form=h('form',{class:'card login'},[h('h2',{text:'Кіру'}),h('label',{for:'code',class:'hint',text:'6 таңбалы кодты енгізіңіз'}),input,msg,btn]);
  form.onsubmit=function(e){
    e.preventDefault();
    var code=input.value.trim().toUpperCase();
    if(code.length!==6){msg.textContent='Код 6 таңбадан тұруы керек.';return}
    msg.textContent='';btn.disabled=true;btn.textContent='Тексерілуде…';
    unlock(code).catch(function(){
      msg.textContent='Код қате.';btn.disabled=false;btn.textContent='Кіру';input.select();
    });
  };
  show(form);input.focus();
  if(!window.crypto||!crypto.subtle){msg.textContent='Сайтты https:// мекенжайы арқылы ашыңыз.';btn.disabled=true}
}
function logout(){
  if(state&&!state.done&&state.items.some(function(x){return x.chosen!=null})&&!confirm('Аккаунттан шығасыз ба? Нәтиже сақталмайды.'))return;
  try{sessionStorage.removeItem('aiaru.session')}catch(e){}
  subjects=null;user=null;state=null;login();
}

var saved=null;
try{saved=JSON.parse(sessionStorage.getItem('aiaru.session'))}catch(e){}
if(saved)open_(bytes(saved.k),saved.n).catch(login);else login();
})();
