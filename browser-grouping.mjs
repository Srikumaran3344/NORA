import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.NORA_PLAYWRIGHT||'playwright');
const browser=await chromium.launch({headless:true,channel:'msedge'}),page=await browser.newPage({viewport:{width:1400,height:1050}});
page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
const role=async r=>page.locator(`[data-role="${r}"]`).click();const tab=async t=>page.locator(`[data-page="${t}"]`).click();
try{
 await page.goto('http://localhost:5173');
 assert.match(await page.locator('#cards .card').first().innerText(),/Freshly packed sourdough/);
 for(const name of ['Wholegrain breakfast packs','Pantry staples bundle']){await page.locator('.card').filter({hasText:name}).getByRole('button',{name:'View listing →'}).click();await page.locator('input[name="quantity"]').fill('3');await page.getByRole('button',{name:'Send request',exact:true}).click();}
 await role('Supplier');await tab('Requests');for(let i=0;i<2;i++)await page.getByRole('button',{name:'Approve & mark ready'}).first().click();
 await role('Transporter');await page.locator('.request-card').filter({hasText:'Wholegrain breakfast packs'}).getByRole('button',{name:'Accept delivery',exact:true}).click();
 assert.match(await page.locator('dialog').innerText(),/Pantry staples bundle/);
 await page.locator('input[name="group0"]').check();await page.getByRole('button',{name:'Accept task',exact:true}).click();assert.match(await page.locator('#form-error').innerText(),/combined load/);
 await page.locator('input[name="capacity"]').check();await page.getByRole('button',{name:'Accept task',exact:true}).click();
 assert.equal(await page.locator('.task-group').count(),1);assert.equal(await page.locator('.task-group .request-card').count(),2);
 await page.screenshot({path:'preview-grouping.png',fullPage:true});
 for(const name of ['Wholegrain breakfast packs','Pantry staples bundle']){await page.locator('.request-card').filter({hasText:name}).getByRole('button',{name:'Confirm pickup',exact:true}).click();await page.locator('input[name="code"]').fill(await page.locator('.code-box strong').textContent());await page.locator('dialog input[type="checkbox"]').check();await page.locator('dialog').getByRole('button',{name:'Confirm pickup',exact:true}).click();}
 await role('Recipient');await tab('Requests');for(const name of ['Wholegrain breakfast packs','Pantry staples bundle']){await page.locator('.request-card').filter({hasText:name}).getByRole('button',{name:'Inspect & confirm receipt'}).click();await page.locator('input[name="code"]').fill(await page.locator('.code-box strong').textContent());await page.getByRole('button',{name:'Complete handover'}).click();}
 await tab('Inventory');await page.locator('.row-card').filter({hasText:'Wholegrain breakfast packs'}).getByRole('button',{name:'Update stock'}).click();await page.locator('input[name="quantity"]').fill('2');await page.locator('input[name="reason"]').fill('Distributed');await page.getByRole('button',{name:'Record adjustment'}).click();
 await tab('Community');assert.match(await page.locator('.impact-panel').innerText(),/You were part of this/);assert.match(await page.locator('.impact-donut').innerText(),/3[\s\S]*packs/);assert.match(await page.locator('.impact-label').nth(0).innerText(),/66.7%[\s\S]*2 packs/);assert.equal(await page.locator('.badge-art').count(),0);
 await page.screenshot({path:'preview-impact.png',fullPage:true});await page.getByRole('button',{name:'boxes',exact:true}).click();assert.match(await page.locator('.impact-total').innerText(),/0 boxes/);
 await page.getByRole('button',{name:'Other',exact:true}).click();await page.locator('input[name=unit]').fill('baskets');await page.getByRole('button',{name:'Show impact',exact:true}).click();assert.match(await page.locator('.impact-total').innerText(),/0 baskets/);await role('Transporter');await tab('Community');assert.equal(await page.evaluate(()=>document.querySelector('.community-grid').compareDocumentPosition(document.querySelector('.impact-panel')) & Node.DOCUMENT_POSITION_FOLLOWING),4);assert.match(await page.locator('main').innerText(),/20 EXP/);assert.match(await page.locator('main').innerText(),/Grouped collection: 2 distinct accepted listings/);
 await page.reload();await tab('Community');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nora-v2')).points.filter(p=>p.groupId).length),1);
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'preview-impact-mobile.png',fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
 console.log('Grouping browser checks passed: earliest-first listings, recommendations, combined-load acknowledgement, grouped task UI, independent handovers, bonus persistence, unit-specific impact and mobile layout.');
}finally{await browser.close();}

