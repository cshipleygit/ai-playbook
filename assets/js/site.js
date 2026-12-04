(function(){
  var root=document.documentElement,btn=document.querySelector('.theme');
  function isDark(){var t=root.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches}
  function label(){btn.setAttribute('aria-label',isDark()?'Switch to light theme':'Switch to dark theme');btn.title=btn.getAttribute('aria-label')}
  if(btn){label();btn.addEventListener('click',function(){var n=isDark()?'light':'dark';root.dataset.theme=n;try{localStorage.setItem('theme',n)}catch(e){}label()})}

  var contents=document.getElementById('contents');if(!contents)return;
  var status=contents.querySelector('.status'),empty=contents.querySelector('.empty'),details=contents.querySelector('.topics');
  function apply(){
    var m=location.hash.match(/^#(tag|tool)=([\w-]+)$/),entries=contents.querySelectorAll('.entry');
    contents.querySelectorAll('.chip').forEach(function(c){c.setAttribute('aria-current',m&&c.getAttribute('href')===location.hash?'true':'false')});
    // Bring the active chip into view inside its scrolling row (phones).
    var cur=contents.querySelector('.chip[aria-current=true]');
    if(cur){var row=cur.closest('.chips');row.scrollLeft+=cur.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-cur.offsetWidth)/2}
    if(!m){document.body.classList.remove('filtered');status.hidden=true;empty.hidden=true;
      entries.forEach(function(e){e.hidden=false});contents.querySelectorAll('.group').forEach(function(g){g.hidden=false});return}
    var attr=m[1]==='tag'?'tags':'tools',val=m[2],any=false;
    entries.forEach(function(e){var on=(' '+e.dataset[attr]+' ').indexOf(' '+val+' ')>-1;e.hidden=!on;any=any||on});
    contents.querySelectorAll('.group').forEach(function(g){g.hidden=!g.querySelector('.entry:not([hidden])')});
    document.body.classList.add('filtered');details.open=true;empty.hidden=any;
    status.innerHTML='';var s=document.createElement('span');
    s.innerHTML='Showing entries '+(m[1]==='tag'?'about the technique ':'using the tool ')+'<strong></strong>';
    s.querySelector('strong').textContent=val;
    var a=document.createElement('a');a.href='#contents';a.className='clear';a.textContent='Clear filter';
    a.addEventListener('click',function(ev){ev.preventDefault();history.replaceState(null,'',location.pathname+location.search);apply();document.getElementById('contents-title').scrollIntoView()});
    status.append(s,a);status.hidden=false;
  }
  window.addEventListener('hashchange',apply);apply();
})();
