import {expect,test} from '@playwright/test';
import {installSupabaseMock} from './mock-supabase.mjs';

test('safety guide is usable without auth, external resources or an API',async({page},info)=>{
  await page.setViewportSize({width:360,height:800});
  const external=[];
  page.on('request',req=>{
    const url=new URL(req.url());
    if(url.hostname!=='127.0.0.1'||url.pathname.startsWith('/api/'))external.push(url.pathname);
  });
  await page.goto('/safety.html');
  await expect(page.locator('h1')).toHaveText('Безопасность и правила');
  await page.getByText('Документы',{exact:true}).first().click();
  await page.locator('#documents summary').first().click();
  await expect(page.locator('#documents details[open] p').first()).toBeVisible();
  expect(external).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('safety.png'),fullPage:true});
});

test('settings clear only the current search history, closing auth wipes fields',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await installSupabaseMock(page);
  await page.addInitScript(()=>localStorage.setItem('fbz:recent-searches','["old"]'));
  await page.goto('/?__e2e=1');
  await page.waitForFunction(()=>typeof CU!=='undefined'&&Boolean(CU));
  await page.evaluate(()=>{
    sessionStorage.setItem(recentSearchKey(),'["mine"]');
    sessionStorage.setItem('fbz:recent-searches:other','["other"]');
    openSettings();
  });
  await expect(page.locator('#settingsOv .settings-actions button').last()).toBeInViewport();
  await page.locator('#privacySettings summary').click();
  await expect(page.locator('#privacyAudience')).toContainText('открыт');
  await page.getByRole('button',{name:'Очистить историю поиска'}).click();
  await expect(page.locator('#privacyResult')).toHaveText('История поиска очищена.');
  expect(await page.evaluate(()=>[localStorage.getItem('fbz:recent-searches'),sessionStorage.getItem(recentSearchKey()),sessionStorage.getItem('fbz:recent-searches:other')])).toEqual([null,null,'["other"]']);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>openAuth());
  await page.locator('#loginPass').fill('dummy-password');
  await page.keyboard.press('Escape');
  await expect(page.locator('#loginPass')).toHaveValue('');
  await expect(page.locator('#rPub')).not.toBeChecked();
});

test('registration pause does not collect email and leaves sign-in available',async({page})=>{
  await installSupabaseMock(page,{sessionUser:null});
  await page.goto('/?__e2e=1');
  await page.locator('[data-fbz-click="shell.open-auth"]:visible').first().click();
  await page.locator('#authLogin [data-fbz-click="shell.switch-to-register"]').click();
  await expect(page.locator('#signupPause')).toBeVisible();
  await expect(page.locator('#authEmail')).toBeHidden();
  await expect(page.locator('#authSendBtn')).toBeHidden();
  await page.locator('#authStep1 [data-fbz-click="shell.switch-to-login"]').click();
  await expect(page.locator('#loginEmail')).toBeFocused();
  await page.locator('#loginPass').fill('sample');
  await page.locator('#authLogin [data-fbz-click="shell.switch-to-register"]').click();
  await expect(page.locator('#signupPause button')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#diaryPreview')).toBeVisible();
  await expect(page.locator('#authOv')).toBeHidden();
  await expect(page.locator('#loginPass')).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-fbz-click="shell.open-auth"]:visible').first()).toBeFocused();
});

for(const lang of ['ru','en'])test('guest diary preview stays ephemeral '+lang,async({page},info)=>{
  await installSupabaseMock(page,{sessionUser:null});
  await page.setViewportSize({width:lang==='ru'?320:390,height:730});
  await page.goto((lang==='ru'?'/':'/en')+'?__e2e=1');
  const start=page.locator('#heroBtns [data-fbz-click="app.preview-diary"]');
  await expect(start).toBeVisible();
  expect(await page.locator('script[src*="diary-preview"]').count()).toBe(0);
  await start.click();
  const demo=page.locator('#diaryPreview');
  await expect(demo).toBeVisible();
  const next=demo.locator('[data-intent="next"]');
  await expect(next).toBeDisabled();
  await expect(demo.locator('.preview-team svg')).toHaveCount(2);
  await expect(demo.locator('.preview-event p')).toContainText('84');
  await expect(demo.locator('[data-round="2"]')).toBeDisabled();
  const pick=n=>demo.locator('[data-score="'+n+'"]').click();
  await pick(1);await pick(9);
  await next.click();await pick(5);await next.click();await pick(7);
  await expect(demo.locator('.preview-response')).toContainText('2 / 3');
  expect(await demo.locator('.preview-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await demo.locator('.preview-panel').screenshot({path:info.outputPath('demo.png')});
  await demo.locator('[data-round="0"]').click();
  await expect(demo.locator('[data-score="9"]')).toHaveAttribute('aria-pressed','true');
  await pick(3);
  await expect(demo.locator('.preview-response')).toContainText('1 / 3');
  await demo.locator('[data-round="2"]').click();
  await expect(demo.locator('[data-score="7"]')).toHaveAttribute('aria-pressed','true');
  await next.click();
  await expect(demo.locator('[aria-pressed="true"]')).toHaveCount(0);
  await pick(3);
  await page.keyboard.press('Escape');
  await expect(start).toBeFocused();
  await start.click();await expect(next).toBeDisabled();
  expect(await page.evaluate(()=>window.__FOOTBAZED_TEST_AUTH__.lastRating())).toBeNull();
  await demo.locator('[data-intent="matches"]').click();
  await expect(demo).toHaveCount(0);
  await expect(page).toHaveURL(/\/matches/);
});

for(const existing of [false,true])test('rating visibility reaches the RPC, existing public rating: '+existing,async({page})=>{
  await installSupabaseMock(page,existing?{}:{feed:[]});
  await page.goto('/match/101?__e2e=1');
  await page.locator('.md-primary-action').click();
  await expect(page.locator('#matchRatingRange')).toBeEnabled();
  await expect(page.locator('#rPub')).toBeChecked({checked:existing});
  await page.locator('#matchRatingRange').fill('9');
  await page.locator('.supporter-neutral-mark').click();
  await page.locator('[data-fbz-click="shell.r-next"]').click();
  await page.locator('#rSave').click();
  await expect(page.locator('#rateOv')).toBeHidden();
  expect(await page.evaluate(()=>window.__FOOTBAZED_TEST_AUTH__.lastRating().p_is_public)).toBe(existing);
});
