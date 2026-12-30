import {expect,test} from '@playwright/test';
import {installSupabaseMock} from './mock-supabase.mjs';
const target='cd291181-2db6-42cb-9f3d-ef84ab3a9660';
const common=Array.from({length:18},(_,i)=>({match_id:101,competition_id:i<9?7:8,home_team_name:'Real Madrid CF',away_team_name:'Manchester City FC',home_club_id:24,away_club_id:31,league_name:i<9?'Champions League':'La Liga',match_date:`2026-09-${String(20-i).padStart(2,'0')}T19:00:00Z`,home_score:2,away_score:1,my_score:9,their_score:i<3?9:i<6?8:5,gap:i<3?0:i<6?1:4}));
test('failed comparison continuation retains its page and retries the same offset',async({page})=>{
  await prepare(page);
  await page.evaluate(()=>{const rpc=window.__FOOTBAZED_TEST_CLIENT__.rpc;let failed=false;window.comparisonOffsets=[];window.__FOOTBAZED_TEST_CLIENT__.rpc=(name,args)=>{if(name==='get_profile_comparison_page'){window.comparisonOffsets.push(args.p_offset);if(args.p_offset===12&&!failed){failed=true;return Promise.resolve({data:null,error:{message:'offline'}});}}return rpc(name,args);};});
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(12);
  await page.locator('#comparisonOverlay').getByRole('button',{name:'Далее →',exact:true}).click();
  await expect(page.locator('#comparisonContent .collection-error')).toBeVisible();
  await expect(page.locator('.comparison-match')).toHaveCount(12);
  await expect(page.locator('#comparisonContent .collection-pagination')).toContainText('1–12 из 18');
  await page.getByRole('button',{name:'Повторить',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(6);
  await expect(page.locator('#comparisonContent .collection-pagination')).toContainText('13–18 из 18');
  expect(await page.evaluate(()=>window.comparisonOffsets)).toEqual([0,12,12]);
});

test('comparison removes retained results when the profile becomes unavailable',async({page})=>{
  await prepare(page);
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(12);
  await page.evaluate(()=>{const rpc=window.__FOOTBAZED_TEST_CLIENT__.rpc;window.__FOOTBAZED_TEST_CLIENT__.rpc=(name,args)=>name==='get_profile_comparison_page'?Promise.resolve({data:null,error:null}):rpc(name,args);});
  await page.locator('#comparisonOverlay').getByRole('button',{name:'Далее →',exact:true}).click();
  await expect(page.locator('#comparisonContent')).toContainText('Сравнение недоступно');
  await expect(page.locator('.comparison-match')).toHaveCount(0);
  await expect(page.locator('.comparison-summary')).toHaveCount(0);
});

test('access denial on continuation clears previous ratings and profile metadata',async({page})=>{
  await prepare(page);
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(12);
  await page.evaluate(()=>{
    const client=window.__FOOTBAZED_TEST_CLIENT__,rpc=client.rpc;
    client.rpc=(name,args)=>name==='get_profile_comparison_page'?Promise.resolve({data:null,error:{code:'42501'}}):rpc(name,args);
  });
  await page.locator('#comparisonOverlay').getByRole('button',{name:'Далее →'}).click();
  await expect(page.locator('#comparisonContent')).toContainText('Сравнение недоступно');
  await expect(page.locator('.comparison-match,.comparison-summary')).toHaveCount(0);
  await expect(page.locator('#comparisonWith')).toBeEmpty();
  await expect(page.locator('#comparisonCompetition option')).toHaveCount(1);
});
test('a removed last page returns to a fresh first page only once',async({page})=>{
  await prepare(page);
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(12);
  await page.evaluate(()=>{
    const client=window.__FOOTBAZED_TEST_CLIENT__,rpc=client.rpc;
    window.pageOffsets=[];
    client.rpc=async(name,args)=>{
      const response=await rpc(name,args);
      if(name==='get_profile_comparison_page'){
        window.pageOffsets.push(args.p_offset);
        Object.assign(response.data,{items:args.p_offset?[]:response.data.items.slice(0,1),total:1,has_more:false});
      }
      return response;
    };
  });
  await page.locator('#comparisonOverlay').getByRole('button',{name:'Далее →'}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(1);
  await expect(page.locator('#comparisonContent')).toContainText('Один общий матч');
  expect(await page.evaluate(()=>window.pageOffsets)).toEqual([12,0]);
});
test('empty comparison offers match search and an empty tournament can be cleared',async({page})=>{
  await prepare(page,{comparisonItems:common.filter(x=>x.competition_id===7)});
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await page.locator('#comparisonFilters').getByLabel('Турнир',{exact:true}).selectOption('8');
  await page.locator('#comparisonContent').getByRole('button',{name:'Все общие турниры',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(9);
  await page.keyboard.press('Escape');
  await prepare(page,{comparisonItems:[]});
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await page.getByRole('button',{name:'Найти просмотренный матч',exact:true}).click();
  await expect(page.locator('#comparisonOverlay')).toHaveAttribute('aria-hidden','true');
  await expect(page.locator('.search-categories').getByRole('button',{name:'Матчи',exact:true})).toHaveAttribute('aria-pressed','true');
});
async function prepare(page,overrides={}){await installSupabaseMock(page,{comparisonItems:common,...overrides});await page.goto(`/profile/${target}?__e2e=1`);await expect(page.getByRole('button',{name:'Сравнить оценки',exact:true})).toBeVisible();}
test('сравнение загружается по нажатию, имеет реальные метрики, страницы и фильтры',async({page})=>{
  await prepare(page);
  expect(await page.locator('script[src*="js/comparison.js"]').count()).toBe(0);
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(12);
  await expect(page.locator('.comparison-summary')).toContainText('33%');
  await expect(page.locator('.comparison-summary')).toContainText('2.8');
  await expect(page.locator('.comparison-sample')).toContainText('6 из 18');
  await expect(page.locator('.comparison-breakdown b')).toHaveText(['3','3','12']);
  await page.locator('#comparisonOverlay').getByRole('button',{name:'Далее →',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(6);
  await expect(page.locator('.comparison-summary')).toContainText('33%');
  await expect(page.locator('#comparisonContent .collection-pagination')).toContainText('13–18 из 18');
  await page.locator('#comparisonFilters').getByLabel('Турнир',{exact:true}).selectOption('7');
  await expect(page.locator('.comparison-match')).toHaveCount(9);
  await expect(page.locator('.comparison-sample')).toContainText('6 из 9');
  await expect(page.locator('.comparison-breakdown b')).toHaveText(['3','3','3']);
  await page.locator('.comparison-sort').getByRole('button',{name:'Различия',exact:true}).click();
  await expect(page.locator('.comparison-match').first()).toContainText('Разница 4');
  await page.locator('.comparison-sort').getByRole('button',{name:'Близкие',exact:true}).click();
  await expect(page.locator('.comparison-match').first()).toContainText('Одинаково');
  await page.keyboard.press('Escape');
  await expect(page.locator('#comparisonOverlay')).toHaveAttribute('aria-hidden','true');
  await expect(page.getByRole('button',{name:'Сравнить оценки',exact:true})).toBeFocused();
});
test('недоступный профиль, пустая выборка и повтор после ошибки имеют честные состояния',async({page})=>{
  await prepare(page,{comparisonUnavailable:true});await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('#comparisonContent')).toContainText('Сравнение недоступно');
  await page.keyboard.press('Escape');
  await prepare(page,{comparisonItems:[]});await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('#comparisonContent')).toContainText('Общих оценок пока нет');
  await expect(page.locator('.comparison-summary')).toHaveCount(0);
  await expect(page.locator('#comparisonFilters')).toBeHidden();
  await page.keyboard.press('Escape');
  await prepare(page,{comparisonError:true});await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('#comparisonContent')).toContainText('Не удалось загрузить сравнение');
  await page.evaluate(()=>{const rpc=window.__FOOTBAZED_TEST_CLIENT__.rpc;window.__FOOTBAZED_TEST_CLIENT__.rpc=(name,args)=>name==='get_profile_comparison_page'?Promise.resolve({data:{profile:{username:'gamlet'},summary:{},total:0,items:[],competitions:[],has_more:false,favorites:[],tournaments:[],players:[]},error:null}):rpc(name,args);});
  await page.getByRole('button',{name:'Повторить',exact:true}).click();await expect(page.locator('#comparisonContent')).toContainText('Общих оценок пока нет');
});
test('запоздавший ответ не восстанавливает закрытую панель или прежний фильтр',async({page})=>{
  await prepare(page);
  await page.evaluate(()=>{const rpc=window.__FOOTBAZED_TEST_CLIENT__.rpc;window.__FOOTBAZED_TEST_CLIENT__.rpc=async(name,args)=>{const r=await rpc(name,args);if(name==='get_profile_comparison_page'&&args.p_filters.sort==='different')await new Promise(resolve=>setTimeout(resolve,600));return r;};});
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await page.locator('.comparison-sort').getByRole('button',{name:'Различия',exact:true}).click();await page.locator('.comparison-sort').getByRole('button',{name:'Близкие',exact:true}).click();
  await expect(page.locator('.comparison-match').first()).toContainText('Одинаково');await page.waitForTimeout(700);
  await expect(page.locator('.comparison-match').first()).toContainText('Одинаково');
  await page.locator('.comparison-sort').getByRole('button',{name:'Различия',exact:true}).click();await page.keyboard.press('Escape');await page.waitForTimeout(700);
  await expect(page.locator('#comparisonOverlay')).toHaveAttribute('aria-hidden','true');await expect(page.locator('#comparisonContent')).toBeEmpty();
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();await expect(page.locator('.comparison-match')).toHaveCount(12);
  await page.evaluate(()=>window.dispatchEvent(new Event('fbz:session-change')));
  await expect(page.locator('#comparisonOverlay')).toHaveAttribute('aria-hidden','true');await expect(page.locator('#comparisonContent')).toBeEmpty();
});
test('общий матч открывается из сравнения и панель закрывается при переходе',async({page})=>{
  await prepare(page);await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();await page.locator('.comparison-match').first().click();
  await expect(page.locator('.md-hero')).toBeVisible();await expect(page.locator('#comparisonOverlay')).toHaveAttribute('aria-hidden','true');
});
for(const theme of ['dark','light'])for(const width of [320,390,1440])for(const accent of width===390?['emerald','ice','gold','mono']:['ice'])test(`сравнение: адаптивность, фокус и контраст ${theme} ${width} ${accent}`,async({page},testInfo)=>{
  await page.setViewportSize({width,height:width===1440?1000:844});
  await page.addInitScript(value=>localStorage.setItem('fbz_appearance',JSON.stringify(value)),{theme,accent});
  await prepare(page);await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();await expect(page.locator('.comparison-match')).toHaveCount(12);
  await expect(page.getByRole('button',{name:'Закрыть сравнение'})).toBeInViewport();
  await expect(page.getByRole('button',{name:'Закрыть сравнение'})).toBeFocused();
  await page.keyboard.press('Shift+Tab');expect(await page.evaluate(()=>document.querySelector('#comparisonOverlay').contains(document.activeElement))).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
  expect(await page.locator('.comparison-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(document.querySelector('#comparisonOverlay').getAnimations({subtree:true}).filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));});
  await page.locator('.comparison-panel').screenshot({path:testInfo.outputPath('comparison.png')});
  await page.addScriptTag({url:'/node_modules/axe-core/axe.min.js'});
  const violations=await page.evaluate(async()=>{const r=await axe.run(document.querySelector('#comparisonOverlay'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return r.violations.filter(x=>['critical','serious','moderate'].includes(x.impact)).map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}));});
  expect(violations).toEqual([]);
});
