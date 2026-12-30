(function(root){
  'use strict';
  const id='diaryPreview';
  // Local illustrations and examples only. No club records or saved ratings.
  const teams={
    north:['Север','M6 26 16 7l10 19-10-6Z'],
    wave:['Волна','M4 15Q9 7 16 13T28 11V17Q23 24 16 18T4 21ZM5 24Q10 19 16 23T27 22V25Q22 29 16 26T5 27Z'],
    dawn:['Заря','M5 21a11 11 0 0 1 22 0h-5a6 6 0 0 0-12 0ZM6 23h20v3H6Z']
  };
  const examples=[
    ['north','wave','2 : 1',8,'«Север» отыгрался на 84-й минуте и забил победный мяч в добавленное время.'],
    ['wave','dawn','0 : 0',5,'За весь матч команды нанесли два удара в створ. Вратарь «Зари» отбил пенальти.'],
    ['dawn','north','3 : 3',9,'После перерыва «Заря» уступала в три мяча. На последней минуте капитан сравнял счёт.']
  ];
  function team(key){
    const [name,path]=teams[key];
    return '<span class="preview-team '+key+'"><svg aria-hidden="true" viewBox="0 0 32 32"><path d="'+path+'"/></svg>'+name+'</span>';
  }
  function open(){
    if(document.getElementById(id))return;
    const dialog=document.createElement('div');
    dialog.className='overlay diary-preview';
    dialog.id=id;
    dialog.dataset.closeBackdrop='true';
    dialog.setAttribute('role','dialog');
    dialog.setAttribute('aria-modal','true');
    dialog.setAttribute('aria-labelledby','previewTitle');
    dialog.innerHTML='<div class="preview-panel"><header><span>Пример дневника</span><button type="button" class="icon-btn" aria-label="Закрыть" data-intent="close">'+ico('close',20)+'</button></header>'+
      '<h2 id="previewTitle">Оцените игру</h2><p class="preview-info">Матчи и оценки друга вымышлены. Ваши ответы исчезнут при закрытии.</p>'+
      '<div class="preview-steps" role="group" aria-label="Матчи дневника">'+examples.map(([home,away],i)=>
        '<button type="button" data-round="'+i+'" aria-label="'+teams[home][0]+' — '+teams[away][0]+'"><span>Матч '+(i+1)+'</span><b></b></button>').join('')+'</div>'+
      '<div class="preview-event" aria-live="polite" aria-atomic="true"></div><div class="preview-choices" role="group" aria-label="Оценка от 1 до 10">'+
      Array.from({length:10},(_,i)=>'<button type="button" aria-pressed="false" data-score="'+(i+1)+'" data-tone="'+root.FBZDomain.ratingTone(i+1)+'" class="rating-ink">'+(i+1)+'</button>').join('')+'</div>'+
      '<div class="preview-response" role="status" aria-atomic="true"></div>'+
      '<footer><button class="btn btn-g" type="button" data-intent="matches">К матчам</button><button class="btn btn-l" type="button" data-intent="next" disabled>Следующая игра</button></footer></div>';
    const scores=[];
    let index=0;
    const event=dialog.querySelector('.preview-event'),response=dialog.querySelector('.preview-response');
    const next=dialog.querySelector('[data-intent="next"]');
    const buttons=[...dialog.querySelectorAll('[data-score]')];
    const steps=[...dialog.querySelectorAll('[data-round]')];
    function showRating(){
      const value=scores[index];
      steps.forEach((step,i)=>{
        step.disabled=i>scores.length;
        step.setAttribute('aria-current',i===index?'step':'false');
        const mark=step.querySelector('b');
        mark.textContent=scores[i]||'';
        mark.className='rating-ink';
        mark.dataset.tone=root.FBZDomain.ratingTone(scores[i]);
        step.setAttribute('aria-label',teams[examples[i][0]][0]+' — '+teams[examples[i][1]][0]+(scores[i]?', '+scores[i]+'/10':''));
      });
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.score)===value)));
      next.disabled=!value;
      next.textContent=index===examples.length-1&&value?'Сначала':'Следующая игра';
      if(!value){response.textContent='Выберите балл, чтобы увидеть оценку друга.';return;}
      const peer=examples[index][3],gap=Math.abs(value-peer);
      const close=scores.filter((s,i)=>Math.abs(s-examples[i][3])<=1).length;
      const result=scores.length===examples.length?'Близкие оценки (±1) — '+close+' / '+scores.length:gap?'Разница '+gap:'Одинаково';
      const ink=n=>'<b class="rating-ink" data-tone="'+root.FBZDomain.ratingTone(n)+'">'+n+'</b>';
      response.innerHTML='<div><span>Вы '+ink(value)+'</span><span>Друг '+ink(peer)+'</span></div><p>'+result+'</p>';
    }
    function round(i){
      index=i;
      const [home,away,score,,story]=examples[index];
      event.innerHTML='<div>'+team(home)+'<strong>'+score+'</strong>'+team(away)+'</div><p>'+story+'</p>';
      showRating();
    }
    dialog.addEventListener('click',e=>{
      const button=e.target.closest('button');
      if(!button||button.disabled)return;
      if(button.dataset.score){scores[index]=Number(button.dataset.score);showRating();return;}
      if(button.hasAttribute('data-round')){round(Number(button.dataset.round));return;}
      const intent=button.dataset.intent;
      if(intent==='next'){
        const target=(index+1)%examples.length;
        if(target===0)scores.length=0;
        round(target);steps[target].focus();return;
      }
      root.FBZOverlay.close(id,intent!=='matches');
      if(intent==='matches')go('matches');
    });
    dialog.addEventListener('fbz:overlay-close',()=>{scores.length=0;dialog.remove();},{once:true});
    round(0);
    document.body.append(dialog);
    root.FBZOverlay.open(id,'[data-intent="close"]');
  }
  root.FBZDiaryPreview=Object.freeze({open});
})(window);
