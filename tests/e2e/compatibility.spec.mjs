import {expect,test} from '@playwright/test';
import {installSupabaseMock} from './mock-supabase.mjs';

test.beforeEach(async({page})=>{await installSupabaseMock(page,{profileSummaries:{'cd291181-2db6-42cb-9f3d-ef84ab3a9660':{
  scope:'public',total:60,average:9,reviewed:2,minimum:9,maximum:9,tournament_count:1,
  distribution:Array.from({length:10},(_,i)=>({rating:10-i,count:i===1?60:0})),
  tournaments:[{id:7,name:'Champions League',votes:60,average:9}]
}}});});

for(const theme of ['dark','light'])test(`${theme}: navigation, filters, ratings and keyboard in each browser`,async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(theme=>localStorage.setItem('fbz_appearance',JSON.stringify({theme,accent:'emerald'})),theme);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/discover?__e2e=1');
  await expect(page.locator('.statistics-row').first()).toBeVisible();
  await page.getByRole('button',{name:'Игроки',exact:true}).click();
  await expect(page.locator('#statisticsList')).toContainText('Jude Bellingham');
  await page.getByRole('searchbox',{name:'Поиск в обзоре'}).fill('Courtois');
  await expect(page.locator('.statistics-row')).toHaveCount(1);
  await page.locator('.statistics-row').press('Enter');
  await expect(page.locator('.player-hero h1')).toHaveText('Thibaut Courtois');
  await page.goto('/match/101?__e2e=1');
  await page.locator('.md-primary-action').click();
  await expect(page.locator('#matchRatingRange')).toBeEnabled();
  await expect(page.locator('#matchRatingRange')).toBeVisible();
  await page.locator('#matchRatingRange').focus();
  await expect(page.locator('#matchRatingRange')).toBeFocused();
  await page.locator('#matchRatingRange').press('Home');
  await expect(page.locator('#rScoreDisp')).toHaveText('—');
  await page.locator('#matchRatingRange').press('ArrowRight');
  await expect(page.locator('#rScoreDisp')).toHaveText('1/10');
  await page.locator('#matchRatingRange').press('End');
  await expect(page.locator('#rScoreDisp')).toHaveText('10/10');
  await page.locator('#matchRatingRange').press('ArrowLeft');
  await expect(page.locator('#rScoreDisp')).toHaveText('9/10');
  await expect(page.locator('#matchRatingRange')).toHaveAttribute('aria-valuetext','9 из 10 — Великолепно');
  await page.getByRole('button',{name:/Продолжить/}).click();
  await page.locator('#rating-player-5292').click();
  await page.locator('#playerRatingRange').press('Home');
  await expect(page.locator('#playerRatingValue')).toHaveText('—');
  await page.locator('#playerRatingRange').press('ArrowRight');
  await expect(page.locator('#playerRatingValue')).toHaveText('1/10');
  await page.locator('#playerRatingRange').press('End');
  await expect(page.locator('#playerRatingValue')).toHaveText('10/10');
  await expect(page.locator('#playerRatingValue')).toHaveAttribute('data-tone','elite');
  await page.keyboard.press('Escape');
  await expect(page.locator('#rateOv')).not.toHaveClass(/on/);
  await page.goto('/profile/cd291181-2db6-42cb-9f3d-ef84ab3a9660?__e2e=1');
  await expect(page.locator('.pstats .pst-v').first()).toHaveText('60');
  await expect(page.locator('.prdist-note')).toContainText('Вся публичная история');
  await expect(page.getByRole('button',{name:'Меню аккаунта bazed',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Сравнить оценки',exact:true}).click();
  await expect(page.locator('.comparison-match')).toHaveCount(1);
  await expect(page.locator('.comparison-sort')).toBeHidden();
  await expect(page.locator('.comparison-pair')).toBeInViewport();
  await expect(page.locator('.comparison-list-heading')).toContainText('Один общий матч');
  await expect(page.locator('.comparison-gap')).toHaveText('Разница 2');
  await page.getByRole('button',{name:'Закрыть сравнение'}).click();
  await expect(page.getByRole('button',{name:'Сравнить оценки',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'Поиск',exact:true}).click();
  await page.locator('#globalSearchInput').fill('Real');
  await expect(page.getByRole('option').first().locator('.search-mark')).toBeVisible();
  await page.locator('#globalSearchInput').press('ArrowDown');await page.locator('#globalSearchInput').press('Enter');
  await expect(page.locator('.entity-hero h1')).toHaveText('Реал Мадрид');
  await page.getByRole('button',{name:'Меню аккаунта bazed',exact:true}).click();
  await page.getByRole('menuitem',{name:'Настройки Тема и цвет интерфейса',exact:true}).click();
  await expect(page.locator(`input[name="setTheme"][value="${theme}"]`)).toBeChecked();
  await expect(page.locator('#settingsOv .settings-head .icon-btn')).toBeFocused();
  await page.getByRole('radio',{name:theme==='dark'?'Светлая Высокий контраст':'Темная Меньше света',exact:true}).locator('..').click();
  await page.getByRole('button',{name:'Отмена',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await expect(page.getByRole('button',{name:'Меню аккаунта bazed',exact:true})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});

for(const theme of ['dark','light'])test(`${theme}: report dialog and own history in each browser`,async({page})=>{
  await page.addInitScript(theme=>localStorage.setItem('fbz_appearance',JSON.stringify({theme,accent:'emerald'})),theme);await page.setViewportSize({width:390,height:844});
  await page.goto('/profile/cd291181-2db6-42cb-9f3d-ef84ab3a9660?__e2e=1');const trigger=page.getByRole('button',{name:'Действия с пользователем',exact:true});await trigger.click();await page.getByRole('button',{name:'Пожаловаться',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Жалоба на профиль'})).toBeVisible();await expect(page.getByLabel('Причина',{exact:true})).toBeFocused();await page.getByLabel('Причина',{exact:true}).selectOption('other');await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
  await page.goto('/profile/3615141a-7700-46b8-9ba5-e4f4450537fc?__e2e=1');await page.getByRole('button',{name:'Мои обращения',exact:true}).click();await expect(page.getByRole('dialog',{name:'Мои обращения'})).toContainText('Обращений пока нет');await expect(page.getByRole('button',{name:'Закрыть обращения',exact:true})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'Мои обращения',exact:true})).toBeFocused();
});

for(const theme of ['dark','light'])test(`${theme}: personal blocking dialogs and keyboard in each browser`,async({page})=>{
  await page.addInitScript(theme=>localStorage.setItem('fbz_appearance',JSON.stringify({theme,accent:'emerald'})),theme);await page.setViewportSize({width:390,height:844});
  await page.goto('/profile/cd291181-2db6-42cb-9f3d-ef84ab3a9660?__e2e=1');const trigger=page.getByRole('button',{name:'Действия с пользователем',exact:true});await trigger.click();await page.getByRole('button',{name:'Заблокировать',exact:true}).click();await expect(page.locator('#confirmAction')).toBeFocused();await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
  await page.goto('/profile/3615141a-7700-46b8-9ba5-e4f4450537fc?__e2e=1');await page.getByRole('button',{name:'Заблокированные',exact:true}).click();await expect(page.getByRole('button',{name:'Закрыть блокировки'})).toBeFocused();await page.keyboard.press('Shift+Tab');await expect(page.getByRole('button',{name:'Закрыть блокировки'})).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'Заблокированные',exact:true})).toBeFocused();
});

for(const viewport of [{width:667,height:375},{width:844,height:390},{width:820,height:1180},{width:1180,height:820},{width:1366,height:768},{width:1920,height:1080},{width:2560,height:1440},{width:3440,height:1440},{width:3840,height:2160}]){
  test(`layout and modal ${viewport.width}×${viewport.height}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.goto('/match/101?__e2e=1');
    await expect(page.locator('.md-hero')).toBeVisible();
    const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,hero:document.querySelector('.md-hero').getBoundingClientRect().width}));
    expect(layout.overflow).toBeLessThanOrEqual(1);
    expect(layout.hero).toBeLessThanOrEqual(1600);
    await page.locator('.md-primary-action').click();
    await page.getByRole('button',{name:/Продолжить/}).click();
    await page.locator('#rating-player-5292').click();
    await page.locator('#playerRatingRange').press('End');
    await expect(page.locator('#playerRatingValue')).toHaveText('10/10');
    const modal=await page.locator('.rate-box').boundingBox();
    expect(modal.y).toBeGreaterThanOrEqual(-1);
    expect(modal.y+modal.height).toBeLessThanOrEqual(viewport.height+1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
  });
}

test('text at 200 percent preserves controls and content',async({page})=>{
  await page.setViewportSize({width:820,height:1180});
  await page.goto('/discover?__e2e=1');
  await expect(page.locator('.statistics-row').first()).toBeVisible();
  await page.addStyleTag({content:'html{font-size:200%!important}'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
  await page.getByRole('button',{name:'Игроки',exact:true}).click();
  await expect(page.locator('#statisticsList')).toContainText('Jude Bellingham');
});
test('branded pickers select dates and exact ratings in each browser',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.setViewportSize({width:390,height:844});
  await page.goto('/discover?__e2e=1');await page.getByLabel('Порядок').click();await page.locator('.fbz-control-panel').getByRole('option',{name:'По числу оценок',exact:true}).click();await expect(page).toHaveURL(/ov_sort=votes/);
  await page.locator('#statisticsFilters-open').click();const date=page.getByLabel('Матчи с');await date.fill('2024-03-31');await date.click();await page.keyboard.press('PageUp');await expect(page.locator('.fbz-control-panel [data-day="2024-02-29"]')).toBeFocused();await page.keyboard.press('Enter');await expect(date).toHaveValue('2024-02-29');await expect(date).toBeFocused();await page.keyboard.press('Escape');
  await page.goto('/match/101?__e2e=1');await page.locator('.md-primary-action').click();await page.locator('#matchRatingRange').fill('9');await expect(page.locator('#matchRatingRange')).toHaveValue('9');await expect(page.locator('#matchRatingRange')).toHaveAttribute('data-tone','elite');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);expect(errors).toEqual([]);
});
