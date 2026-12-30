import io
import json
import sqlite3
import subprocess
import tempfile
import unittest
import zipfile
from http.client import HTTPConnection
from threading import Thread
from http.server import ThreadingHTTPServer
from pathlib import Path
from functools import partial
import city_server as cs


class CityTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = cs.prepare(temp.name)
        self.state = json.loads(subprocess.check_output(
            ['node','-e',"console.log(JSON.stringify(require('./docs/manager/engine').seed()))"],cwd=cs.ROOT))
        self.db = sqlite3.connect(self.path)
        self.addCleanup(self.db.close)
        self.db.row_factory = sqlite3.Row

    def request(self, action, token='', **data):
        with self.db:
            self.db.execute('begin immediate')
            return cs.dispatch(self.db,token,action,data)

    def create(self, name, code=''):
        return self.request('register',name=name,password='offline-example',invite=code)[1]

    def test_seats_and_ownership(self):
        manager = self.create('manager')
        self.request('save',manager,state=self.state,rev=0)
        stranger = self.create('other')
        self.assertIsNone(self.request('session',stranger)[0]['state'])
        code=self.request('invite',manager,member='u31')[0]['code']
        rep = self.create('member',code)
        with self.assertRaises(cs.Problem):
            self.create('replay',code)
        seat = self.request('session',rep)[0]
        self.assertEqual(seat['role'],'sales')
        self.assertEqual([t['id'] for t in seat['state']['tasks']],['t0'])
        self.assertNotIn('teams',seat['state'])
        with self.assertRaises(cs.Problem):
            self.request('save',rep,rev=1,state=self.state)
        with self.assertRaises(cs.Problem):
            self.request('respond',rep,rev=1,id='t1',feedback='no',status='已完成')
        self.request('respond',rep,rev=1,id='t0',feedback='和店长已确认',status='已完成')
        got = self.request('session',manager)[0]
        self.assertEqual(got['state']['tasks'][0]['feedback'],'和店长已确认')
        with self.assertRaises(cs.Problem):
            self.request('save',manager,rev=1,state=self.state)
        lead = self.create('lead',self.request('invite',manager,member='u30')[0]['code'])
        self.request('claim',lead,rev=2,id='winter')
        marked=self.request('session',manager)[0]['state']['projects'][0]['confirmed']
        self.assertTrue(marked[3])
        self.request('logout',lead)
        self.assertEqual(self.request('session',lead)[0]['role'],'guest')
        with self.assertRaises(cs.Problem):
            self.request('login',name='lead',password='incorrect')
        signed,_=self.request('login',name='lead',password='offline-example')
        self.assertEqual(signed['role'],'lead')
        self.assertNotIn(b'offline-example', self.path.read_bytes())

    def test_shared_login_permissions(self):
        form = dict(name='一线销售', password='sales-test-only')
        with self.assertRaises(cs.Problem):
            self.request('register', role='join', **form)
        rep, token = self.request('register', role='sales', **form)
        self.assertEqual(rep['role'], 'sales')
        self.assertIsNone(rep['state'])
        for action in ('save', 'invite', 'claim', 'respond'):
            with self.assertRaises(cs.Problem) as error:
                self.request(action, token, rev=0, state=self.state)
            self.assertEqual(error.exception.code, 403)
        self.request('logout', token)
        rep, token = self.request('login', role='manager', **form)
        self.assertEqual(rep['role'], 'sales')
        manager, owner = self.request('register', token, name='新经理', password='mgr-test-only', role='manager')
        self.assertEqual(manager['role'], 'manager')
        self.assertEqual(self.request('session', token)[0]['role'], 'guest')
        with self.assertRaises(cs.Problem):
            self.request('save', owner, actor='另一位经理', rev=0, state=self.state)
        self.request('save', owner, actor='新经理', rev=0, state=self.state)
        code = self.request('invite', owner, member='u31')[0]['code']
        seat, _ = self.request('register', name='受邀成员', password='seat-test-only', role='manager', invite=code)
        self.assertEqual(seat['role'], 'sales')
        self.assertEqual(seat['state']['person']['id'], 'u31')

    def test_extract_office_file_without_persistence(self):
        stream=io.BytesIO()
        with zipfile.ZipFile(stream,'w') as f:
            f.writestr('word/document.xml','<doc><p><r><t>新签 40 家</t></r></p></doc>')
            f.writestr('xl/worksheets/sheet1.xml','<sheet><row><c t="s"><v>0</v></c><c><v>30</v></c></row></sheet>')
            f.writestr('xl/sharedStrings.xml','<sst><si><t>动销</t></si></sst>')
        self.assertIn('新签 40 家',cs.read_document(stream.getvalue(),'docx'))
        self.assertIn('动销 30',cs.read_document(stream.getvalue(),'xlsx'))

    def test_local_http(self):
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(cs.CityHandler,directory=str(cs.PUBLIC)))
        server.workspace=self.path
        self.addCleanup(server.server_close)
        Thread(target=server.serve_forever,daemon=True).start()
        self.addCleanup(server.shutdown)
        conn=HTTPConnection('127.0.0.1',server.server_port,timeout=5)
        self.addCleanup(conn.close)
        for path,status in [('/login/',200),('/access.js',200),('/manager/',200),('/app/',200),('/.env',404),('/accounts.sqlite',404)]:
            conn.request('GET',path)
            response=conn.getresponse()
            self.assertEqual(response.status,status)
            response.read()
        headers={'Content-Type':'application/json','X-BizPilot':'city'}
        for origin,expected in [('https://example.invalid',403),('http://127.0.0.1:'+str(server.server_port),200)]:
            conn.request('POST','/api/city/register',json.dumps(dict(name='city',password='example-password')),dict(headers,Origin=origin))
            response=conn.getresponse()
            self.assertEqual(response.status,expected)
            if expected==200:
                self.assertIn('HttpOnly',response.getheader('Set-Cookie'))
            response.read()
