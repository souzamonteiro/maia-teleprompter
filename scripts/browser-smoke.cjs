// Optional dev-only smoke. In a separate test environment install Playwright,
// then run with the local server started. Uses simulated camera and keyboard.
const { chromium } = require('playwright');
(async()=>{
  const browser=await chromium.launch({
    ...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),
    headless:true,
    args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']
  });
  try{
    const context=await browser.newContext({viewport:{width:1280,height:800},permissions:['camera','microphone'],acceptDownloads:true});
    const page=await context.newPage();
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const url=process.env.BASE_URL||'http://127.0.0.1:8080/';
    await page.goto(url);
    await page.waitForFunction(()=>document.querySelector('#prompt-text').children.length>0);
    await page.click('#remote-button');
    await page.selectOption('#learn-action','next');
    await page.click('#learn-button');
    await page.keyboard.press('F8');
    await page.waitForFunction(()=>document.querySelector('#mapping-list').textContent.includes('F8'));
    await page.locator('#remote-dialog [data-close]').last().click();
    await page.keyboard.press('F8');
    await page.waitForFunction(()=>document.querySelector('#prompt-scroll').scrollTop>0);
    await page.click('#settings-button');
    await page.selectOption('[data-setting=countdown]','0');
    await page.locator('#settings-dialog [data-close]').last().click();
    await page.click('#enable-camera');
    await page.waitForFunction(()=>document.querySelector('#camera').srcObject && document.querySelector('#placeholder').hidden);
    await page.click('#record');
    await page.waitForFunction(()=>document.querySelector('#record-status').dataset.state==='recording');
    await page.waitForTimeout(1100);
    await page.keyboard.press('p');
    await page.waitForFunction(()=>document.querySelector('#record-status').dataset.state==='paused');
    await page.keyboard.press('p');
    await page.waitForFunction(()=>document.querySelector('#record-status').dataset.state==='recording');
    await page.waitForTimeout(1100);
    await page.keyboard.press('.');
    await page.waitForFunction(()=>!document.querySelector('#review-button').disabled);
    await page.click('#review-button');
    await page.waitForFunction(()=>document.querySelector('#review-video').readyState>=1);
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#download-video')]);
    if(await download.failure())throw Error('Download failed');
    console.log('Recorded (fake capture):',await page.locator('#video-info').textContent(),download.suggestedFilename());
    await page.locator('#review-dialog [data-close]').click();
    for(const [width,height] of [[390,844],[844,390],[1280,800]]){
      await page.setViewportSize({width,height});
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow horizontal '+width+'x'+height);
      console.log('No horizontal overflow:',width,height);
    }
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#prompt-text').children.length>0);
    if(errors.length)throw Error(errors.join('\n'));
    console.log('Smoke: controls, simulated capture, file, layout width and offline shell OK');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
