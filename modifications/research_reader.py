"""Bounded public documentation retrieval. Never reads project files or credentials."""
import concurrent.futures, datetime, html.parser, json, re, sys
import urllib.parse, urllib.request, xml.etree.ElementTree as ET
import ipaddress, socket, gzip, zlib, io

HOSTS=('dev.epicgames.com','docs.blender.org','docs.unity3d.com','docs.unity.com',
       'help.autodesk.com','learn.microsoft.com','docs.nvidia.com','docs.python.org',
       'developer.mozilla.org','doc.qt.io','docs.godotengine.org','www.sidefx.com',
       'docs.unrealengine.com','docs.opencv.org','docs.ros.org','docs.github.com',
       'dev.mysql.com','www.postgresql.org','docs.docker.com','pytorch.org')
CATALOG=[
 ('Control Rig space switching parent transform', 'https://dev.epicgames.com/documentation/en-us/unreal-engine/re-parent-control-rig-controls-in-real-time-in-unreal-engine'),
 ('Control Rig Full Body IK preferred angles limits stretch pelvis', 'https://dev.epicgames.com/documentation/en-us/unreal-engine/control-rig-full-body-ik-in-unreal-engine'),
 ('Control Rig animation debug editor runtime', 'https://dev.epicgames.com/documentation/en-us/unreal-engine/control-rig-editor-in-unreal-engine'),
 ('Blender Child Of constraint inverse parent influence', 'https://docs.blender.org/manual/en/latest/animation/constraints/relationship/child_of.html')]
STOP={'the','and','for','with','from','official','documentation','docs','unreal','engine','blender','ue5','ue','how','use','using','software','animation'}

def allowed_url(url):
    try:
        u=urllib.parse.urlsplit(url)
        return u.scheme=='https' and u.hostname in HOSTS and not u.username and not u.password and u.port in (None,443)
    except (ValueError,TypeError):return False

def safe_query(q):
    return isinstance(q,str) and 3<=len(q)<=180 and not re.search(r'://|[A-Za-z]:[\\/]|@|api[_ -]?key|sk-[a-zA-Z0-9]|password|密码|[0-9a-f]{8}-[0-9a-f-]{27}',q,re.I)

def public_url(url):
    try:
        u=urllib.parse.urlsplit(url);host=(u.hostname or '').lower().rstrip('.')
        if u.scheme!='https' or u.username or u.password or u.port not in (None,443) or '.' not in host or host.endswith(('.local','.localhost','.internal','.lan')):return False
        if re.search(r'(?:token|secret|password|api.?key|authorization)',u.query,re.I):return False
        try:return ipaddress.ip_address(host).is_global
        except ValueError:return True
    except (ValueError,TypeError):return False

def require_public_host(url):
    if not public_url(url):raise ValueError('仅支持无凭证的公开 HTTPS 网页')
    addresses=socket.getaddrinfo(urllib.parse.urlsplit(url).hostname,443,type=socket.SOCK_STREAM)
    if not addresses or any(not ipaddress.ip_address(a[4][0]).is_global for a in addresses):raise ValueError('不读取本机或内网地址')

class PublicRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        require_public_host(newurl)
        return super().redirect_request(req,fp,code,msg,headers,newurl)

def read_response(response):
    limit=2_000_000;body=response.read(limit+1)
    if len(body)>limit:raise ValueError('页面超过读取上限')
    encoding=response.headers.get('Content-Encoding','').lower().strip()
    if encoding=='gzip':body=gzip.GzipFile(fileobj=io.BytesIO(body)).read(limit+1)
    elif encoding=='deflate':body=zlib.decompressobj().decompress(body,limit+1)
    elif encoding not in ('','identity'):raise ValueError('暂不支持此页面的压缩格式')
    if len(body)>limit:raise ValueError('解压后页面超过读取上限')
    text=body.decode(response.headers.get_content_charset() or 'utf8',errors='replace')
    if text.count('\ufffd')>max(5,len(text)//100):raise ValueError('页面文字编码无法可靠读取')
    return text

def download_user_page(url):
    require_public_host(url)
    with urllib.request.build_opener(PublicRedirect()).open(urllib.request.Request(url,headers={'User-Agent':'PromptWorkbench-Research/1.1','Accept':'text/html,text/plain'}),timeout=12) as response:
        if response.headers.get_content_type() not in ('text/html','text/plain','application/xhtml+xml'):raise ValueError('不是可读文字')
        return read_response(response)

class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def __init__(self,search=False):super().__init__();self.search=search
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        u=urllib.parse.urlsplit(newurl)
        search_ok=self.search and u.scheme=='https' and u.hostname in ('www.bing.com','cn.bing.com') and not u.username
        if not allowed_url(newurl) and not search_ok:raise ValueError('重定向不在官方文档来源内')
        return super().redirect_request(req,fp,code,msg,headers,newurl)

def download(url,search=False):
    if not search and not allowed_url(url):raise ValueError('非官方文档地址')
    opener=urllib.request.build_opener(SafeRedirect(search))
    with opener.open(urllib.request.Request(url,headers={'User-Agent':'PromptOptimizer-Research/1.0','Accept':'text/html,application/rss+xml'}),timeout=12) as response:
        content_type=response.headers.get_content_type()
        if not search and content_type not in ('text/html','text/plain','application/xhtml+xml'):raise ValueError('页面不是可读文档')
        return read_response(response)

class PageParser(html.parser.HTMLParser):
    def __init__(self):
        super().__init__();self.stack=[];self.body=[];self.main=[];self.article=[];self.title=[]
    def handle_starttag(self,tag,attrs):
        if tag not in ('meta','link','img','input','br','hr','source','wbr','area','base','embed','param','track'):self.stack.append(tag)
        if tag in ('p','div','li','h1','h2','h3','h4','tr','br'):self.handle_data('\n')
    def handle_endtag(self,tag):
        if tag in self.stack:self.stack=self.stack[:len(self.stack)-1-self.stack[::-1].index(tag)]
        if tag in ('p','li','h1','h2','h3','h4','tr'):self.handle_data('\n')
    def handle_data(self,data):
        if any(t in self.stack for t in ('script','style','nav','header','footer','noscript','svg')):return
        if 'title' in self.stack:self.title.append(data);return
        self.body.append(data)
        if 'main' in self.stack:self.main.append(data)
        if 'article' in self.stack:self.article.append(data)

def extract_page(page):
    p=PageParser();p.feed(page)
    content=p.article if len(''.join(p.article))>200 else p.main if p.main else p.body
    text='\n'.join(re.sub(r'\s+',' ',line).strip() for line in ''.join(content).splitlines())
    return ''.join(p.title).strip()[:250],re.sub(r'\n{3,}','\n\n',text)

def terms(query):return {w.lower() for w in re.findall(r'[A-Za-z][A-Za-z0-9_-]{2,}',query) if w.lower() not in STOP}
def score(text,query):return sum(1 for w in terms(query) if w in text.lower())
def select_excerpt(text,query):
    paragraphs=[p for p in text.splitlines() if len(p.strip())>35]
    ranked=sorted(enumerate(paragraphs),key=lambda x:score(x[1],query),reverse=True)[:10]
    selected=[p[:1200] for i,p in sorted(ranked)]
    return (text[:400]+'\n'+'\n'.join(selected))[:7000]

def search_web(query):
    xml=download('https://www.bing.com/search?format=rss&q='+urllib.parse.quote(query),search=True)
    if '<!DOCTYPE' in xml or '<!ENTITY' in xml:raise ValueError('无效搜索结果')
    root=ET.fromstring(xml)
    return [{'title':x.findtext('title',''),'url':x.findtext('link','')} for x in root.findall('./channel/item')[:10]]

def collect(plan,search=search_web,fetch=download,fetch_user=download_user_page):
    queries=plan.get('queries',[])[:3]
    if not queries or not all(safe_query(q) for q in queries):raise ValueError('检索词无效；请只使用软件名称与技术问题，不包含路径、账号或密钥。')
    combined=' '.join(queries);failures=[];searches=[];candidates={}
    user_urls=plan.get('userUrls',[])
    if not isinstance(user_urls,list) or len(user_urls)>4 or any(not public_url(u) for u in user_urls):raise ValueError('网页链接无效：最多 4 个公开 HTTPS 链接，不支持本机、内网或带登录凭证的地址。')
    for u in user_urls:candidates[u]='你添加的网页'
    for u in plan.get('candidateUrls',[])[:4]:
        if allowed_url(u):candidates.setdefault(u,'模型提出的官方文档候选')
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        futures={pool.submit(search,q):q for q in queries}
        for future,q in futures.items():
            try:
                rows=future.result();searches.append({'query':q,'results':len(rows)})
                for row in rows:
                    u=row.get('url','')
                    if allowed_url(u) and score(row.get('title','')+' '+u,combined)>=2:candidates.setdefault(u,'网页搜索结果')
            except Exception:searches.append({'query':q,'error':'搜索服务未返回可用结果'})
    for title,u in CATALOG:
        if score(title,combined)>=3:candidates.setdefault(u,'官方文档索引匹配')
    candidates=list(candidates.items())[:8]
    def read(item):
        url,discovery=item
        try:
            explicit=url in user_urls
            title,text=extract_page(fetch_user(url) if explicit else fetch(url))
            if len(text)<350 or re.search(r'Access Denied|Just a moment|Verify you are human|Page not found',title+' '+text[:200],re.I):raise ValueError('页面被拦截或内容不足')
            relevance=score(title+' '+text,combined)
            if relevance<2 and not explicit:raise ValueError('原文与本轮检索词不够相关')
            return {'title':title,'url':url,'excerpt':select_excerpt(text,combined),'readAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'discovery':discovery,'relevance':relevance,'kind':'official' if allowed_url(url) else 'user-webpage','limitation':'仅读取公开网页文字；未播放视频、未识别图片、未展开或登录读取完整评论。' if explicit else '官方文档正文，不是本地工程的验证结果。'}
        except Exception:return {'url':url,'error':'未读取到相关正文（访问失败、内容不足或不相关）'}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(read,candidates))
    sources=[]
    for r in results:
        if 'error' in r:failures.append(r)
        else:sources.append(r)
    sources=sorted(sources,key=lambda r:(r['url'] in user_urls,r['relevance']),reverse=True)[:6]
    return {'sources':sources,'searches':searches,'failures':failures,'retrievedAt':datetime.datetime.now(datetime.timezone.utc).isoformat()}

if __name__=='__main__':
    try:
        raw=sys.stdin.read(12001)
        if len(raw)>12000:raise ValueError('检索请求过长')
        result={'ok':True,'data':collect(json.loads(raw))}
    except Exception as e:result={'ok':False,'error':str(e)[:300]}
    print(json.dumps(result,ensure_ascii=True))
