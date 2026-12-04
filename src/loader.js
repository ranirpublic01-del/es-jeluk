(function(){
  var NL=window.localStorage,API='/api/',
      tok=NL.getItem('lapak-cloud-token')||'',user=NL.getItem('lapak-cloud-user')||'',
      ver=0,data={},timer=null,lastSent='',dead=false,root=null,pill=null,pillTxt=null;
  function el(t,p,k){var e=document.createElement(t),i;for(i in p){if(i==='style')Object.assign(e.style,p[i]);else e[i]=p[i]}(k||[]).forEach(function(c){e.appendChild(typeof c==='string'?document.createTextNode(c):c)});return e}
  function call(path,method,body,auth,keep){
    var o={method:method,headers:{'Content-Type':'application/json'}};
    if(auth&&tok)o.headers.Authorization='Bearer '+tok;
    if(body)o.body=JSON.stringify(body);
    if(keep)o.keepalive=true;
    return fetch(API+path,o).then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{ok:r.ok,status:r.status,j:j}})});
  }
  function boot(){var s=document.createElement('script');s.textContent=document.getElementById('game-src').textContent;document.body.appendChild(s)}
  function setPill(t){if(pillTxt)pillTxt.textContent=t}
  function makePill(guest){
    if(pill)return;
    pillTxt=el('span',{textContent:guest?'Mode tamu (simpan di perangkat ini)':'tersimpan'});
    var btn=el('button',{id:'c-out',textContent:guest?'Masuk':'Keluar',onclick:guest?function(){NL.removeItem('lapak-cloud-guest');location.reload()}:logout,style:{marginLeft:'8px',border:'0',borderRadius:'8px',padding:'2px 8px',cursor:'pointer',background:'#f4cf2e',color:'#2b2400',font:'inherit'}});
    pill=el('div',{id:'c-pill',style:{position:'fixed',left:'8px',bottom:'8px',zIndex:'50',background:'rgba(15,59,71,.88)',color:'#fff',borderRadius:'12px',padding:'4px 10px',font:'600 12px system-ui,sans-serif',pointerEvents:'auto'}},[guest?'':'\uD83D\uDC64 '+user+' \u00B7 ',pillTxt,btn]);
    document.body.appendChild(pill);
  }
  function logout(){push(false,true).then(function(){NL.removeItem('lapak-cloud-token');NL.removeItem('lapak-cloud-user');location.reload()})}
  function install(){
    var st={getItem:function(k){return Object.prototype.hasOwnProperty.call(data,k)?data[k]:null},setItem:function(k,v){data[k]=String(v);sched()},removeItem:function(k){delete data[k];sched()},clear:function(){data={};sched()},key:function(i){return Object.keys(data)[i]||null}};
    Object.defineProperty(st,'length',{get:function(){return Object.keys(data).length}});
    try{Object.defineProperty(window,'localStorage',{value:st,configurable:true})}catch(e){}
    document.addEventListener('visibilitychange',function(){if(document.hidden)push(false,true)});
    window.addEventListener('pagehide',function(){push(false,true)});
  }
  function sched(){if(timer||dead)return;setPill('menyimpan\u2026');timer=setTimeout(function(){timer=null;push(false)},8000)}
  function push(force,keep){
    if(dead)return Promise.resolve();
    var payload=JSON.stringify(data);
    if(!force&&payload===lastSent){setPill('tersimpan');return Promise.resolve()}
    return call('data','PUT',{data:data,ver:ver,force:!!force},true,keep&&payload.length<60000).then(function(r){
      if(r.ok){ver=r.j.updated;lastSent=payload;setPill('tersimpan')}
      else if(r.status===409){conflict()}
      else if(r.status===401){dead=true;setPill('sesi berakhir');expired()}
      else if(r.status===429){setPill('menyimpan\u2026');timer=null;sched()}
      else setPill('gagal menyimpan')
    }).catch(function(){setPill('offline, akan dicoba lagi');timer=null;sched()});
  }
  function conflict(){
    if(confirm('Simpanan di perangkat lain lebih baru.\n\nOK = pakai simpanan terbaru dari server (halaman dimuat ulang)\nBatal = timpa dengan progres di layar ini')){location.reload()}
    else push(true);
  }
  function expired(){showLogin('Sesi berakhir. Masuk lagi untuk melanjutkan.')}
  function begin(j){
    data=j.data||{};ver=j.updated||0;
    var had=Object.keys(data).length>0;
    lastSent=had?JSON.stringify(data):'';
    if(!had&&NL.getItem('lapak-save')&&confirm('Ada simpanan di perangkat ini. Pindahkan ke profil '+user+'?')){
      for(var i=0;i<NL.length;i++){var k=NL.key(i);if(k&&k.indexOf('lapak-')===0&&k.indexOf('lapak-cloud')!==0)data[k]=NL.getItem(k)}
    }
    install();if(root){root.style.display='none'}
    makePill(false);boot();
    if(JSON.stringify(data)!==lastSent)sched();
  }
  function load(){
    return call('data','GET',null,true).then(function(r){
      if(r.ok)begin(r.j);
      else if(r.status===401){tok='';NL.removeItem('lapak-cloud-token');showLogin('Sesi berakhir. Masuk lagi.')}
      else showLogin('Server tidak dapat dihubungi. Coba lagi atau main sebagai tamu.');
    }).catch(function(){showLogin('Tidak ada koneksi ke server. Coba lagi atau main sebagai tamu.')});
  }
  function showLogin(msg){
    if(root){root.remove&&root.remove()}
    var S={width:'100%',boxSizing:'border-box',padding:'10px 12px',margin:'6px 0',border:'2px solid #b9d8e0',borderRadius:'12px',font:'16px system-ui,sans-serif'},
        B={width:'100%',boxSizing:'border-box',padding:'11px',margin:'6px 0',border:'0',borderRadius:'12px',font:'600 16px system-ui,sans-serif',cursor:'pointer'};
    var u=el('input',{id:'c-u',placeholder:'Nama pengguna',autocomplete:'username',maxLength:20,style:S}),
        p=el('input',{id:'c-p',type:'password',placeholder:'Kata sandi (min. 6 karakter)',autocomplete:'current-password',style:S}),
        iv=el('input',{id:'c-i',placeholder:'Kode undangan (jika diminta)',style:S}),
        er=el('p',{id:'c-e',textContent:msg||'',style:{color:'#c2412d',minHeight:'1.3em',margin:'4px 0',font:'14px system-ui,sans-serif'}});
    function go(action){
      er.textContent='';
      call('auth','POST',{action:action,username:u.value,password:p.value,invite:iv.value},false).then(function(r){
        if(!r.ok){er.textContent=(r.j&&r.j.error)||'Gagal. Coba lagi.';return}
        tok=r.j.token;user=r.j.username;NL.setItem('lapak-cloud-token',tok);NL.setItem('lapak-cloud-user',user);NL.removeItem('lapak-cloud-guest');
        load();
      }).catch(function(){er.textContent='Tidak ada koneksi ke server.'});
    }
    var b1=el('button',{id:'c-login',textContent:'Masuk',onclick:function(){go('login')},style:Object.assign({background:'#f4cf2e',color:'#2b2400'},B)}),
        b2=el('button',{id:'c-reg',textContent:'Daftar profil baru',onclick:function(){go('register')},style:Object.assign({background:'#d9eef4',color:'#0f3b47'},B)}),
        b3=el('button',{id:'c-guest',textContent:'Main sebagai tamu (simpan di perangkat ini)',onclick:function(){NL.setItem('lapak-cloud-guest','1');if(root)root.style.display='none';makePill(true);boot()},style:Object.assign({background:'transparent',color:'#4f7580',textDecoration:'underline'},B)});
    root=el('div',{id:'c-root',style:{position:'fixed',left:'0',top:'0',right:'0',bottom:'0',zIndex:'100',background:'#d9eef4',display:'flex',alignItems:'center',justifyContent:'center',padding:'16px',overflow:'auto'}},[
      el('div',{style:{background:'#fffdf3',border:'2px solid #b9d8e0',borderRadius:'20px',padding:'22px',width:'100%',maxWidth:'380px',color:'#0f3b47'}},[
        el('h1',{textContent:'\uD83C\uDF4B Lapak Es Lemon',style:{margin:'0 0 4px',font:'700 26px system-ui,sans-serif'}}),
        el('p',{textContent:'Masuk atau buat profil. Progresmu tersimpan di server dan hanya bisa dibuka dengan kata sandimu.',style:{margin:'0 0 10px',font:'14px system-ui,sans-serif',color:'#4f7580'}}),
        u,p,iv,er,b1,b2,b3])]);
    document.body.appendChild(root);
  }
  if(NL.getItem('lapak-cloud-guest')==='1'){makePill(true);boot();return}
  if(tok)load();else showLogin('');
})();
