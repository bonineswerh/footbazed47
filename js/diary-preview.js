(function(root){
  'use strict';
  const id='diaryPreview';
  const examples=[['Север','Волна','2 : 1',8],['Волна','Заря','0 : 0',5],['Заря','Север','3 : 3',9]];
  function open(){
    if(document.getElementById(id))return;
    const dialog=document.createElement('div');
    dialog.className='overlay diary-preview';
    dialog.id=id;
    dialog.dataset.closeBackdrop='true';
    dialog.setAttribute('role','dialog');
    dialog.setAttribute('aria-modal','true');
    dialog.setAttribute('aria-labelledby','previewTitle');
    dialog.innerHTML='<div class="preview-panel"><header><span>Пример дневника</span><button type="button" class="icon-btn" aria-label="Закрыть" data-intent="close">×</button></header>'+
      '<h2 id="previewTitle">Оцените игру</h2><p class="preview-info">Матчи и оценки друга вымышлены. Ваши ответы исчезнут при закрытии.</p>'+
      '<div class="preview-event"></div><div class="preview-choices" role="group" aria-label="Оценка от 1 до 10">'+
      Array.from({length:10},(_,i)=>'<button type="button" aria-pressed="false" data-score="'+(i+1)+'">'+(i+1)+'</button>').join('')+'</div>'+
      '<div class="preview-response" role="status" aria-live="polite"></div>'+
      '<footer><button class="btn btn-g" type="button" data-intent="matches">К матчам</button><button class="btn btn-l" type="button" data-intent="next" disabled>Следующая игра</button></footer></div>';
    const scores=[];
    let index=0;
    const event=dialog.querySelector('.preview-event'),response=dialog.querySelector('.preview-response');
    const next=dialog.querySelector('[data-intent="next"]');
    const buttons=[...dialog.querySelectorAll('[data-score]')];
    function round(){
      const [home,away,score]=examples[index];
      event.innerHTML='<small>'+(index+1)+' / '+examples.length+'</small><div><span>'+home+'</span><b>'+score+'</b><span>'+away+'</span></div>';
      response.textContent='Выберите балл, чтобы увидеть оценку друга.';
      buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
      next.disabled=true;
      next.textContent=index===examples.length-1?'Сначала':'Следующая игра';
    }
    function rate(value){
      scores[index]=value;
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.score)===value)));
      const peer=examples[index][3],gap=Math.abs(value-peer);
      const close=scores.filter((s,i)=>Math.abs(s-examples[i][3])<=1).length;
      const result=index===examples.length-1
        ?'Близкие оценки (±1) — '+close+' / '+scores.length
        :gap?'Разница '+gap:'Одинаково';
      response.innerHTML='<div><span>Вы <b>'+value+'</b></span><span>Друг <b>'+peer+'</b></span></div><p>'+result+'</p>';
      next.disabled=false;
    }
    dialog.addEventListener('click',e=>{
      const button=e.target.closest('button');
      if(!button||button.disabled)return;
      if(button.dataset.score){rate(Number(button.dataset.score));return;}
      const intent=button.dataset.intent;
      if(intent==='next'){
        index=(index+1)%examples.length;
        if(index===0)scores.length=0;
        round();buttons[0].focus();return;
      }
      root.FBZOverlay.close(id,intent!=='matches');
      if(intent==='matches')go('matches');
    });
    dialog.addEventListener('fbz:overlay-close',()=>{scores.length=0;dialog.remove();},{once:true});
    round();
    document.body.append(dialog);
    root.FBZOverlay.open(id,'[data-intent="close"]');
  }
  root.FBZDiaryPreview=Object.freeze({open});
})(window);
