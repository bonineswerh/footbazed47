(function(root){
  'use strict';
  let state=null;
  const overlayId='comparisonOverlay';
  function current(s){return state===s&&CU?.id===s.user&&routeVersion===s.route&&profileVersion===s.profile&&CP==='profile';}
  function mount(){
    if(document.getElementById(overlayId))return;
    const overlay=document.createElement('div');
    overlay.id=overlayId;overlay.className='overlay comparison-overlay';overlay.tabIndex=-1;
    overlay.setAttribute('aria-hidden','true');overlay.dataset.closeBackdrop='true';
    overlay.innerHTML='<section class="comparison-panel" role="dialog" aria-modal="true" aria-labelledby="comparisonTitle" aria-describedby="comparisonWith">'
      +'<header><div><h2 id="comparisonTitle">Сравнение оценок</h2><p id="comparisonWith"></p></div><button class="btn btn-g comparison-close" type="button" aria-label="Закрыть сравнение" data-fbz-click="comparison.close">'+ico('close',20)+'</button></header>'
      +'<div class="comparison-body"><div id="comparisonOverview"></div>'
      +'<form id="comparisonFilters" class="comparison-filters"><div><label for="comparisonCompetition">Турнир</label><select id="comparisonCompetition" class="input" name="competition_id"><option value="">Все общие турниры</option></select></div><fieldset class="comparison-order"><legend>Порядок матчей</legend><input type="hidden" name="sort" value="recent"><div class="comparison-sort" role="group" aria-label="Порядок матчей">'+[['recent','Сначала новые'],['closest','Близкие'],['different','Различия']].map(([value,label])=>'<button class="btn btn-g" type="button" '+FBZActions.attrs('comparison.sort',[value])+' aria-pressed="'+(value==='recent')+'">'+label+'</button>').join('')+'</div></fieldset></form>'
      +'<div id="comparisonContent" aria-busy="true"></div></div></section>';
    overlay.addEventListener('fbz:overlay-close',()=>{
      state=null;document.getElementById('comparisonContent').replaceChildren();document.getElementById('comparisonOverview').replaceChildren();document.getElementById('comparisonWith').textContent='';
    });
    const form=overlay.querySelector('form');form.addEventListener('submit',event=>event.preventDefault());
    form.addEventListener('change',()=>{if(!state)return;state.filters={competition_id:form.elements.competition_id.value,sort:form.elements.sort.value};state.offset=0;load();});
    document.body.append(overlay);
  }
  function score(value,decimals=0){const s=root.FBZDomain.ratingPresentation(value,decimals);return '<b class="comparison-rating rating-ink" data-tone="'+s.tone+'">'+s.value+'<span class="score-denominator">/10</span></b>';}
  function row(item){
    const date=new Date(item.match_date).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
    const result=item.home_score!==null&&item.away_score!==null?Number(item.home_score)+' : '+Number(item.away_score)+' · ':'';
    return '<li><button type="button" class="comparison-match" '+FBZActions.attrs('comparison.match',[Number(item.match_id)])+'><span class="comparison-match-info"><span class="collection-marks" aria-hidden="true">'+root.matchClubMark(item,'home','collection-mark')+root.matchClubMark(item,'away','collection-mark')+'</span><span><strong>'+esc(FBZNames.club(item.home_team_name))+' — '+esc(FBZNames.club(item.away_team_name))+'</strong><small>'+esc(result+FBZNames.competition(item.league_name)+' · '+date)+'</small></span></span><span class="comparison-pair"><span><small>Вы</small>'+score(item.my_score)+'</span><span><small>'+esc(state.peer)+'</small>'+score(item.their_score)+'</span></span><span class="comparison-gap" data-same="'+(Number(item.gap)===0)+'">'+(Number(item.gap)===0?'Одинаково':'Разница '+Number(item.gap))+'</span><span class="comparison-open" aria-hidden="true">'+ico('chevron',16)+'</span></button></li>';
  }
  function interests(data){
    const favorites=(data.favorites||[]).map(club=>'<button class="comparison-interest" type="button" '+FBZActions.attrs('comparison.club',[Number(club.id)])+'>'+root.FBZMedia.visual({entity:club,kind:'club',className:'collection-mark'})+'<span><strong>'+esc(FBZNames.club(club))+'</strong><small>'+({both:'Любимый клуб у вас обоих',mine:'Ваш любимый клуб',theirs:'Любимый клуб болельщика'}[club.side]||'Любимый клуб')+'</small></span></button>').join('');
    const tournaments=(data.tournaments||[]).map(t=>'<li><strong>'+esc(FBZNames.competition(t.name))+'</strong><span><span>Вы: <b>'+Number(t.my_votes)+'</b></span><span>'+esc(state.peer)+': <b>'+Number(t.their_votes)+'</b></span></span></li>').join('');
    const players=(data.players||[]).map(p=>'<button class="comparison-interest" type="button" '+FBZActions.attrs('comparison.player',[Number(p.id)])+'>'+root.FBZMedia.visual({entity:p,kind:'player',className:'collection-mark'})+'<span><strong>'+esc(p.name)+'</strong><small>Вы: '+root.FBZDomain.ratingPresentation(p.my_average,1).value+' · '+Number(p.my_votes)+' оценок</small><small>'+esc(state.peer)+': '+root.FBZDomain.ratingPresentation(p.their_average,1).value+' · '+Number(p.their_votes)+' оценок</small></span></button>').join('');
    return '<details class="comparison-interests"><summary>Клубы, турниры и игроки</summary><p>Любимые клубы выбраны в профилях. Остальные показатели — по публичным оценкам'+(state.filters.competition_id?' выбранного турнира':'')+'.</p><div class="comparison-interest-grid"><section><h4>Любимые клубы</h4>'+(favorites||'<p>Любимые клубы пока не выбраны.</p>')+'</section><section><h4>Турниры, которые вы оцениваете</h4>'+(tournaments?'<ul class="comparison-tournaments">'+tournaments+'</ul>':'<p>Публичных оценок турниров пока нет.</p>')+'</section></div><section class="comparison-players"><h4>Игроки, которых вы оба оцениваете</h4><p>Не менее двух публичных оценок игрока у каждого.</p>'+(players||'<p>Общих часто оцениваемых игроков пока нет.</p>')+'</section></details>';
  }
  function breakdown(total,similar,exact){
    const values=[exact,similar-exact,total-similar];
    if(!values.every(n=>Number.isInteger(n)&&n>=0))return '';
    const labels=['Совпали','Разница в 1 балл','Разница от 2 баллов'];
    return '<div class="comparison-breakdown"><div class="comparison-track" aria-hidden="true">'+
      values.map(n=>'<i style="flex-grow:'+n+'"></i>').join('')+'</div><ul>'+
      values.map((n,i)=>'<li><span>'+labels[i]+'</span> <b>'+n+'</b></li>').join('')+'</ul></div>';
  }
  function render(data,s){
    const sum=data.summary||{},total=Number(data.total)||0,items=data.items||[],similar=Number(sum.similar_matches)||0;
    const form=document.getElementById('comparisonFilters');
    form.hidden=total<2&&!s.filters.competition_id;
    form.querySelector('fieldset').hidden=total<2;
    const metrics=[['Общих матчей',total],['Средняя разница',total?Number(sum.average_gap).toFixed(1):'—']];
    const summary='<section class="comparison-summary" aria-label="Итог сравнения"><div class="comparison-verdict"><strong>'+Number(sum.similar_percent)+'%</strong><div><h3>Близкие оценки</h3><p class="comparison-sample">'+similar+' из '+total+'</p><small>Разница не больше одного балла</small></div></div>'+
      '<div class="comparison-metrics">'+metrics.map(([label,value])=>'<div><strong>'+value+'</strong><span>'+label+'</span></div>').join('')+'</div>'+
      breakdown(total,similar,Number(sum.exact_matches))+'</section>';
    document.getElementById('comparisonOverview').innerHTML=total<2?'':summary+'<details class="comparison-method"><summary>Как считается сравнение</summary><p>Учитываем только публичные оценки завершённых матчей. Средняя разница измеряется в баллах из 10.</p></details>'+(total&&total<5?'<p class="comparison-sample comparison-caution">Пока мало общих оценок — результат может заметно меняться.</p>':'');
    const page=items.length?'<ol class="comparison-matches" aria-label="Общие оценки матчей">'+items.map(row).join('')+'</ol>':'<div class="empty-state"><strong>'+(s.filters.competition_id?'Нет общих оценок этого турнира':'Общих оценок пока нет')+'</strong><p>Сравнение появится, когда вы оба публично оцените один завершённый матч.</p><button class="btn btn-g" type="button" data-fbz-click="'+(s.filters.competition_id?'comparison.clear-filter':'comparison.find-match')+'">'+(s.filters.competition_id?'Все общие турниры':'Найти просмотренный матч')+'</button></div>';
    const pagination='<div class="collection-pagination"><span role="status">'+(items.length?(s.offset+1)+'–'+(s.offset+items.length)+' из '+total:'Нет записей')+'</span><div><button class="btn btn-g btn-sm" type="button" data-fbz-click="comparison.previous" '+(s.offset===0?'disabled':'')+'>Назад</button><button class="btn btn-g btn-sm" type="button" data-fbz-click="comparison.next" '+(!data.has_more?'disabled':'')+'>Далее →</button></div></div>';
    const order={recent:'От новых матчей к старым',closest:'Сначала минимальная разница оценок',different:'Сначала максимальная разница оценок'}[s.filters.sort];
    const heading=total===1?'<h3>Один общий матч</h3><p>Пока рано судить о сходстве вкусов.</p>':'<h3>Общие матчи</h3><p class="sr-only" role="status">'+order+'</p>';
    return (total?'<div class="comparison-list-heading">'+heading+'</div>':'')+page+(total>12?pagination:'')+interests(data);
  }
  function unavailable(s,content){
    s.confirmed=null;s.hasMore=false;s.peer='';
    const form=document.getElementById('comparisonFilters');
    form.hidden=true;form.elements.competition_id.options.length=1;
    document.getElementById('comparisonWith').textContent='';
    document.getElementById('comparisonOverview').replaceChildren();
    content.innerHTML='<div class="empty-state" role="status"><strong>Сравнение недоступно</strong><p>Профиль закрыт или больше недоступен.</p></div>';
  }
  async function load(){
    const s=state;if(!s||!current(s))return;
    const version=++s.version;s.loading=true;
    const query={filters:{...s.filters},offset:s.offset};
    const retained=s.confirmed&&JSON.stringify(s.confirmed.filters)===JSON.stringify(query.filters)?s.confirmed:null;
    const content=document.getElementById('comparisonContent');content.setAttribute('aria-busy','true');
    content.querySelector('.collection-error')?.remove();
    if(retained)content.querySelectorAll('.collection-pagination button').forEach(button=>button.disabled=true);
    else {s.confirmed=null;document.getElementById('comparisonOverview').replaceChildren();content.innerHTML='<div class="loading" role="status"><div class="spin"></div><span class="sr-only">Загрузка сравнения</span></div>';}
    try{
      const data=await root.FBZData.getProfileComparisonPage(s.uid,{filters:query.filters,offset:query.offset,limit:12});
      if(!current(s)||version!==s.version)return;
      if(!data)return unavailable(s,content);
      // Ratings can disappear between pages. Discard the old rows before a single restart.
      if(query.offset>0&&!data.items?.length){
        s.confirmed=null;s.offset=0;
        if(Number(data.total)>0)return load();
        query.offset=0;
      }
      const select=document.getElementById('comparisonFilters').elements.competition_id;
      const selected=s.filters.competition_id;
      select.innerHTML='<option value="">Все общие турниры</option>'+(data.competitions||[]).map(c=>'<option value="'+Number(c.id)+'">'+esc(FBZNames.competition(c.name))+'</option>').join('');
      if(selected&&![...select.options].some(o=>o.value===selected)){
        select.add(new Option('Турнир недоступен',selected));
      }
      select.value=selected;
      s.peer=data.profile?.username?'@'+data.profile.username:'Болельщик';
      document.getElementById('comparisonWith').textContent='Вы и '+s.peer;
      const restoreFocus=retained&&(content.contains(document.activeElement)||document.activeElement===document.body);
      s.confirmed={...query,data};s.failed=false;
      s.hasMore=Boolean(data.has_more);s.nextOffset=Number(data.next_offset);content.innerHTML=render(data,s);
      if(restoreFocus){const first=content.querySelector('.comparison-match');if(first&&query.offset!==retained.offset){first.focus({preventScroll:true});first.scrollIntoView({block:'nearest',behavior:'instant'});}else{const status=content.querySelector('.collection-pagination [role="status"]');if(status){status.tabIndex=-1;status.focus({preventScroll:true});}}}
    }catch(error){if(current(s)&&version===s.version){
      if(['42501','PGRST301','PGRST302','PGRST303'].includes(error?.code)||[401,403,404].includes(Number(error?.status||error?.statusCode)))return unavailable(s,content);
      if(retained&&!root.FBZDomain.canRetainReadResult(error)){
        s.confirmed=null;s.hasMore=false;
        document.getElementById('comparisonOverview').replaceChildren();
        content.replaceChildren();
      }
      s.failed=true;
      const errorMarkup='<div class="collection-error" role="status"><span>Не удалось загрузить сравнение</span><button class="btn btn-g btn-sm" type="button" data-fbz-click="comparison.retry">Повторить</button></div>';
      if(s.confirmed)content.insertAdjacentHTML('afterbegin',errorMarkup);else content.innerHTML=errorMarkup;
    }}
    finally{if(current(s)&&version===s.version){s.loading=false;content.setAttribute('aria-busy','false');}}
  }
  function open(uid){
    if(!CU||uid===CU.id||CP!=='profile')return;
    mount();state={uid,user:CU.id,route:routeVersion,profile:profileVersion,filters:{competition_id:'',sort:'recent'},offset:0,version:0,loading:false,hasMore:false};
    const form=document.getElementById('comparisonFilters');form.reset();form.hidden=true;form.elements.sort.value='recent';form.elements.competition_id.innerHTML='<option value="">Все общие турниры</option>';
    document.querySelectorAll('.comparison-sort button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===0)));
    root.FBZOverlay.open(overlayId,'.comparison-close');return load();
  }
  function close(restore=true){root.FBZOverlay.close(overlayId,restore);state=null;}
  function page(direction){if(!state||state.loading||state.failed)return;if(direction>0&&state.hasMore)state.offset=state.nextOffset;else if(direction<0&&state.offset>0)state.offset=Math.max(0,state.offset-12);else return;load();}
  root.FBZComparison=Object.freeze({open,close});
  root.FBZActions.register({
    'comparison.close':()=>close(),'comparison.retry':()=>load(),
    'comparison.previous':()=>page(-1),'comparison.next':()=>page(1),
    'comparison.sort':(event,element,[sort])=>{if(!state||!['recent','closest','different'].includes(sort)||state.filters.sort===sort)return;state.filters.sort=sort;state.offset=0;document.getElementById('comparisonFilters').elements.sort.value=sort;document.querySelectorAll('.comparison-sort button').forEach(button=>button.setAttribute('aria-pressed',String(button===element)));load();},
    'comparison.clear-filter':()=>{if(!state)return;state.filters.competition_id='';state.offset=0;document.getElementById('comparisonCompetition').value='';load();},
    'comparison.find-match':()=>{close(false);openGlobalSearch('match');},
    'comparison.match':(event,element,[id])=>{close(false);go('md',{mid:id});},
    'comparison.club':(event,element,[id])=>{close(false);go('club',{id});},
    'comparison.player':(event,element,[id])=>{close(false);go('player',{id});}
  });
})(window);
