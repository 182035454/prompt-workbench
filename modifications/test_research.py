import unittest
from research_reader import allowed_url, extract_page, select_excerpt, safe_query, collect, public_url

class ResearchTests(unittest.TestCase):
    def test_compressed_webpage_is_decoded_and_not_mistaken_for_readable_text(self):
        import gzip,io,email.message
        from research_reader import read_response
        class Response(io.BytesIO):pass
        html='<title>视频介绍</title><main>作者公开的技术说明。</main>'
        r=Response(gzip.compress(html.encode()));r.headers=email.message.Message();r.headers['Content-Encoding']='gzip';r.headers['Content-Type']='text/html; charset=utf-8'
        self.assertEqual(read_response(r),html)
        bad=Response(b'\xff'*400);bad.headers=email.message.Message()
        with self.assertRaises(ValueError):read_response(bad)
    def test_user_webpages_are_public_https_and_private_targets_are_rejected(self):
        self.assertTrue(public_url('https://www.bilibili.com/video/BV1234/'))
        for u in ['https://localhost/a','https://127.0.0.1/a','https://10.1.2.3/a','https://[::1]/a','https://host.local/a','https://user:pass@example.com/a','https://example.com/a?token=secret','file:///C:/x']:
            self.assertFalse(public_url(u))
    def test_explicit_web_source_is_read_and_video_limit_is_not_hidden(self):
        u='https://www.bilibili.com/video/BV1234/'
        result=collect({'queries':['UE5 Niagara animation'],'userUrls':[u]},search=lambda q:[],fetch=lambda u:'',fetch_user=lambda u:'<title>作者介绍</title><main><p>'+('Niagara particles animation explanation. '*20)+'</p></main>')
        self.assertEqual(result['sources'][0]['url'],u)
        self.assertEqual(result['sources'][0]['kind'],'user-webpage')
        self.assertIn('视频',result['sources'][0]['limitation'])
    def test_only_public_official_sources_and_no_credentials(self):
        self.assertTrue(allowed_url('https://docs.blender.org/manual/en/latest/animation/index.html'))
        for url in ['http://docs.blender.org/x','https://docs.blender.org.evil.test/x','https://127.0.0.1/x','file:///C:/secret','https://user:pass@docs.blender.org/x']:
            self.assertFalse(allowed_url(url))

    def test_search_queries_never_contain_paths_or_keys(self):
        self.assertTrue(safe_query('UE5 Control Rig space switching'))
        for q in ['C:\\Users\\Alice\\project', 'api_key=secret', 'alice@example.com', 'https://private.test/file']:
            self.assertFalse(safe_query(q))

    def test_extracts_article_not_navigation_or_executable_content(self):
        title,text=extract_page('<title>Space Switching</title><nav>Store Menu</nav><main><h1>Space Switching</h1><p>Switch parent with transform compensation.</p><script>steal()</script></main>')
        self.assertEqual(title,'Space Switching');self.assertIn('transform compensation',text)
        self.assertNotIn('steal',text);self.assertNotIn('Store Menu',text)
        excerpt=select_excerpt(text+'\nUnrelated news.','parent transform compensation')
        self.assertIn('transform compensation',excerpt)

    def test_failed_or_irrelevant_download_is_not_counted_as_read(self):
        plan={'queries':['Blender child constraint inverse'],'candidateUrls':['https://docs.blender.org/manual/en/latest/animation/constraints/relationship/child_of.html']}
        result=collect(plan,search=lambda q:[],fetch=lambda u:'<title>Access denied</title><main>Verify you are human</main>')
        self.assertEqual(result['sources'],[]);self.assertTrue(result['failures'])

    def test_reads_real_page_content_and_keeps_search_separate(self):
        url='https://docs.blender.org/manual/en/latest/animation/constraints/relationship/child_of.html'
        plan={'queries':['Blender Child Of constraint inverse'],'candidateUrls':[url]}
        text='<title>Child Of Constraint</title><main><h1>Child Of Constraint</h1><p>'+('Use inverse to preserve the transform when changing the parent constraint. '*12)+'</p></main>'
        result=collect(plan,search=lambda q:[{'url':url,'title':'Child Of'}],fetch=lambda u:text)
        self.assertEqual(len(result['sources']),1);self.assertEqual(result['sources'][0]['url'],url)
        self.assertIn('preserve the transform',result['sources'][0]['excerpt']);self.assertTrue(result['sources'][0]['readAt'])

if __name__=='__main__':unittest.main()
