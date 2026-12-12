"""Exercise real captured data at a Pages project subpath; screenshots are CI artifacts."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os, shutil, tempfile, threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass

def main():
 screenshots=ROOT/'browser-checks';screenshots.mkdir(exist_ok=True)
 with tempfile.TemporaryDirectory() as temporary:
  shutil.copytree(ROOT/'dist',Path(temporary)/'museumdrawer')
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temporary));threading.Thread(target=server.serve_forever,daemon=True).start()
  try:
   with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'));page=browser.new_page(viewport={'width':1280,'height':1000});errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(f'http://127.0.0.1:{server.server_port}/museumdrawer/');page.locator('#cards article').first.wait_for(timeout=60000)
    assert page.locator('#cards article').count()>0
    page.locator('#query').fill('zz_no_source_4982');assert page.locator('#empty').is_visible();assert page.locator('#stat-records').inner_text()=='0'
    page.locator('#query').fill('<img src=x onerror=alert(1)>');assert page.locator('#cards img').count()==0
    page.locator('#reset').click();page.locator('[data-region="halifax"]').click();assert 'Halifax' in page.locator('#coverage-details').inner_text()
    page.locator('#era').select_option('historic');assert page.locator('#stat-modern').inner_text()=='0'
    page.locator('#cards button').first.click();assert page.locator('#detail').is_visible();assert page.locator('#detail a').first.get_attribute('href').startswith('https://www.gbif.org/occurrence/')
    page.locator('#close-detail').click()
    with page.expect_download() as download:page.locator('#export').click()
    assert download.value.suggested_filename.startswith('museumdrawer-halifax-')
    page.locator('#reset').click();page.locator('#map .mapcell').first.click();assert page.locator('#clear-cell').is_visible();page.locator('#clear-cell').click()
    page.set_viewport_size({'width':360,'height':844})
    for button in page.locator('[data-region]').all():
     button.click()
     city=button.locator('strong').inner_text()
     assert city in page.locator('#map').text_content()
     assert city in page.locator('#coverage-details').inner_text()
     assert page.locator('#cards article').count()>0
     assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.set_viewport_size({'width':1280,'height':1000})
    page.locator('#snapshot').select_option(index=page.locator('#snapshot option').count()-1);page.locator('#load-status').wait_for(state='hidden',timeout=60000);assert page.locator('#cards article').count()>0
    page.locator('[data-region="langley"]').click();page.locator('#reset').click();page.evaluate('window.scrollTo(0,0)');page.screenshot(path=str(screenshots/'desktop.png'),full_page=True)
    page.set_viewport_size({'width':390,'height':844})
    page.screenshot(path=str(screenshots/'mobile.png'),full_page=True)
    geometry=page.evaluate("""() => ({viewport:innerWidth,document:document.documentElement.scrollWidth,
      wide:[...document.querySelectorAll('body *')].map(el=>({tag:el.tagName,id:el.id,
        className:typeof el.className==='string'?el.className:'',right:el.getBoundingClientRect().right}))
        .filter(el=>el.right>innerWidth+1).slice(0,20)})""")
    assert geometry['document']<=geometry['viewport']+1,geometry
    page.locator('.drawer-tabs a[href="./library/"]').click()
    page.locator('#results article').first.wait_for()
    assert page.locator('#results article h3 a').first.get_attribute('href').startswith('https://www.biodiversitylibrary.org/bibliography/')
    page.locator('#query').fill('birds Canada')
    page.locator('#to').fill('1950')
    page.locator('#books button').first.click()
    page.locator('#results article').first.wait_for()
    assert page.locator('#results article').count()==8
    assert int(page.locator('#results article aside').first.evaluate('n=>n.firstChild.textContent'))<=1950
    page.locator('#next').click()
    page.wait_for_function("document.querySelector('#range').textContent.startsWith('9–')")
    page.locator('#query').fill('xzyq_nonexistent')
    page.locator('#books button').first.click()
    page.wait_for_function("document.querySelector('#count').textContent==='0 titles'")
    page.locator('#mentions').click()
    page.locator('#results article .pages a').first.wait_for()
    assert page.locator('#results article .pages a').first.get_attribute('href').startswith('https://www.biodiversitylibrary.org/page/')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.screenshot(path=str(screenshots/'library.png'))
    page.locator('#name').fill('Corvus corax')
    page.locator('#species button').first.click()
    assert page.locator('#note a').first.get_attribute('href').endswith('/name/Corvus_corax')
    page.locator('.drawer-tabs a[href="../"]').click()
    page.locator('#cards button').first.click()
    page.locator('#detail a[href*="library"]').click()
    page.locator('#species').wait_for(state='visible')
    assert page.locator('#name').input_value()
    import json
    from urllib.parse import parse_qs, urlparse
    saved=json.loads((ROOT/'web/names/opening.json').read_text())
    requests=[]
    def names_response(route):
     requests.append(route.request.url)
     params=parse_qs(urlparse(route.request.url).query)
     if params['q'][0]=='server failure':
      return route.fulfill(status=503,headers={'Access-Control-Allow-Origin':'*'})
     hit=saved['examples'][0]['hit']
     size=int(params['limit'][0])
     offset=int(params['offset'][0])
     route.fulfill(json={'total':size+1,'offset':offset,'limit':size,'result':[hit]*(1 if offset else size)},
                   headers={'Access-Control-Allow-Origin':'*'})
    page.route('https://api.checklistbank.org/**',names_response)
    page.locator('.drawer-tabs a[href="../names/"]').click()
    page.locator('#results article').first.wait_for()
    assert len(requests)==0
    for width in [1280,320,390]:
     page.set_viewport_size({'width':width,'height':860})
     assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
     page.screenshot(path=str(screenshots/f'names-{width}.png'),full_page=True)
    if page.locator('#results aside a').count():
     expected=page.locator('#results aside a strong').first.inner_text().split()[0]
     page.locator('#results aside a').first.click()
     page.locator('#cards button').first.wait_for()
     assert page.locator('#stat-records').inner_text()==expected
     assert page.locator('#exactName').is_checked()
     page.locator('#cards button').first.click()
     page.locator('#detail a[href*="names/"]').click()
     page.locator('#results article').first.wait_for()
    assert len(requests)==0
    page.locator('#query').fill('Canada goose')
    page.locator('#mode').select_option('common')
    page.locator('#search').click()
    page.locator('#next').wait_for()
    assert 'content=VERNACULAR_NAME' in requests[-1]
    page.locator('#next').click()
    page.wait_for_function("document.querySelector('#next').disabled && !document.querySelector('#prev').disabled")
    assert f"/dataset/{saved['key']}/" in requests[-1]
    page.locator('#query').fill('server failure')
    page.locator('#search').click()
    page.wait_for_function("document.querySelector('#message').textContent.includes('Previous results')")
    assert page.locator('#results article').count()==1
    assert not errors,errors;browser.close()
  finally:server.shutdown()
 print('Browser checks passed: subpath, real data, filters, detail, CSV, map, history and mobile')
if __name__=='__main__':main()
