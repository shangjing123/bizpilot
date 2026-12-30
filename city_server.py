"""Loopback workspace for BizPilot. Only docs/ is served as static content."""
import base64
from contextlib import closing
import hashlib
import hmac
from http.cookies import SimpleCookie
import http.server
import io
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import subprocess
import sys
import time
from urllib.parse import urlsplit
from xml.etree import ElementTree as XML
import zipfile

STORE = Path.home() / '.bizpilot-city'
COOKIE = 'bizpilot_city'
SOLO_SALES = '@sales'  # Reserved seat in an independent, empty workspace.
TTL = 12 * 3600
ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / 'docs'
SQL = """
CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY, rev INTEGER DEFAULT 0, state TEXT);
CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, salt BLOB, verifier BLOB, space TEXT, member TEXT, UNIQUE(space,member));
CREATE TABLE IF NOT EXISTS invites(digest TEXT PRIMARY KEY, space TEXT, member TEXT, expires INTEGER);
CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY, name TEXT, expires INTEGER);
CREATE TABLE IF NOT EXISTS throttle(name TEXT PRIMARY KEY, failures INTEGER, until_ts INTEGER);
"""


def prepare(folder=STORE):
    folder = Path(folder)
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    path = folder / 'accounts.sqlite'
    with closing(sqlite3.connect(path)) as db:
        db.executescript(SQL)
    path.chmod(0o600)
    return path


class Problem(Exception):
    def __init__(self, message, code=400):
        super().__init__(message)
        self.code = code


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def password_hash(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 600000)


def get_session(db, token):
    return db.execute('''select name,space,member,state,rev from sessions
        join users using(name) join workspaces on workspaces.id=users.space
        where digest=? and expires>?''', (digest(token), time.time())).fetchone()


def snapshot(row):
    if not row:
        return {'role': 'guest'}
    if row['member'] == SOLO_SALES:
        return dict(name=row['name'], role='sales', rev=row['rev'], state=None)
    state = json.loads(row['state'] or 'null')
    user = dict(name=row['name'], role='manager', rev=row['rev'], state=state)
    if row['member']:
        state = state or {}
        person = next((p for p in state.get('people', []) if p['id'] == row['member']), None)
        if not person:
            raise Problem('成员档案不可用，请联系项目负责人。', 403)
        # A sales seat can only see its own work list. No peer or full project data.
        lead = person['lead']
        subset = [p['id'] for p in state['people'] if p['id'] == person['id'] or
                  (lead and p['g'] == person['g'])]
        projects = []
        for project in state['projects']:
            group = project['splits'][person['g']]
            targets = group if lead else project['members'][person['id']]
            projects.append(dict(id=project['id'], name=project['name'], end=project['end'],
                                 targets=targets, group=group if lead else None, confirmed=project["confirmed"][person["g"]], closed=project["closed"],
                                 actual=project['actual'][person['id']]))
        user.update(role='lead' if lead else 'sales', state=dict(
            person=person, tasks=[t for t in state['tasks'] if t['who'] in subset],
            projects=projects, people={p['id']:p['name'] for p in state['people'] if p['id'] in subset}))
    return user


def authenticate(db, action, data):
    name = str(data.get('name', '')).strip().lower()
    password = data.get('password')
    if not re.fullmatch(r'[\w.\-]{2,32}', name) or not isinstance(password, str) or not 8 <= len(password) <= 128:
        raise Problem('账号用 2–32 个字母、数字或汉字，密码用 8–128 个字符。')
    now = int(time.time())
    if db.execute('select 1 from throttle where name=? and failures>=8 and until_ts>?', (name, now)).fetchone():
        raise Problem('尝试次数太多，请十分钟后再试。', 429)
    old = db.execute('select * from users where name=?', (name,)).fetchone()
    if action == 'register':
        if old:
            raise Problem('账号已存在，请改用登录。', 409)
        salt = secrets.token_bytes(16)
        code = str(data.get('invite', '')).strip()
        if code:
            invite = db.execute('select * from invites where digest=? and expires>?',
                                (digest(code), now)).fetchone()
            if not invite:
                raise Problem('邀请码无效、已使用或已过期。')
            space, member = invite['space'], invite['member']
            db.execute('delete from invites where space=? and member=?', (space, member))
        else:
            # Existing clients created managers by default. Invitations always
            # derive their permission from the seat, never the submitted role.
            role = data.get('role', 'manager')
            if role not in ('sales', 'manager'):
                raise Problem('请选择工作角色或填写团队邀请码。')
            space, member = secrets.token_hex(16), SOLO_SALES if role == 'sales' else ''
            db.execute('insert into workspaces(id) values(?)', (space,))
        db.execute('insert into users values(?,?,?,?,?)', (name, salt, password_hash(password, salt), space, member))
    else:
        check = password_hash(password, old['salt'] if old else bytes(16))
        if not old or not hmac.compare_digest(old['verifier'], check):
            db.execute('delete from throttle where until_ts<=?', (now,))
            db.execute('insert into throttle values(?,1,?) on conflict(name) do update set failures=failures+1',
                       (name, now+600))
            db.commit()
            raise Problem('账号或密码不正确。', 401)
    db.execute('delete from throttle where name=?', (name,))
    token = secrets.token_urlsafe(32)
    db.execute('delete from sessions where expires<=?', (now,))
    db.execute('insert into sessions values(?,?,?)', (digest(token), name, now+TTL))
    return snapshot(get_session(db, token)), token


def read_document(raw, ext):
    if len(raw) > 5_000_000:
        raise Problem('请使用小于 5 MB 的文件。')
    if ext == 'pdf' and sys.platform == 'darwin':
        # Apple's PDFKit reads the text layer. The PDF stays on this machine.
        script = """ObjC.import('PDFKit')
        ObjC.import('Foundation')
        var data = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile
        var pdf = $.PDFDocument.alloc.initWithData(data)
        if(pdf && pdf.pageCount>0 && pdf.pageCount<=100) ObjC.unwrap(pdf.string).slice(0,30000)"""
        result = subprocess.run(['/usr/bin/osascript', '-l', 'JavaScript', '-e', script],
                                input=raw, capture_output=True, timeout=20)
        if not result.returncode and result.stdout.strip():
            return result.stdout.decode()[:30000]
        raise Problem('没有读取到可用的 PDF 文本，请改用文字版或粘贴通知。')
    if ext not in ('docx', 'xlsx'):
        raise Problem('请粘贴文字，或使用 TXT、CSV、Markdown、DOCX、XLSX 文件。')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        if len(z.infolist()) > 1000 or sum(x.file_size for x in z.infolist()) > 22_000_000:
            raise Problem('解压后文件过大，请只保留项目通知部分。')

        def parts(key, tag):
            body = z.read(key)
            if b'<!DOCTYPE' in body.upper():
                raise Problem('不支持此文档结构。')
            return XML.fromstring(body).findall('.//{*}'+tag)
        if ext == 'docx':
            return '\n'.join(''.join(p.itertext()) for p in parts('word/document.xml', 'p'))[:30000]
        shared = [''.join(s.itertext()) for s in parts('xl/sharedStrings.xml', 'si')] if 'xl/sharedStrings.xml' in z.namelist() else []
        lines = []
        for row in parts('xl/worksheets/sheet1.xml', 'row')[:500]:
            cells = []
            for c in row.findall('{*}c')[:60]:
                value = c.findtext('{*}v') or c.findtext('{*}is/{*}t') or ''
                cells.append(shared[int(value)] if c.get('t') == 's' else value)
            lines.append(' '.join(cells))
        return '\n'.join(lines)[:30000]


def dispatch(db, token, action, data):
    if action in ('register', 'login'):
        result = authenticate(db, action, data)
        if token:
            db.execute('delete from sessions where digest=?', (digest(token),))
        return result
    if action == 'logout':
        db.execute('delete from sessions where digest=?', (digest(token),))
        return {}, ''
    if action == 'extract':
        return {'text': read_document(base64.b64decode(data['file'], validate=True), data['ext'])}, None
    user = get_session(db, token)
    if action == 'session':
        return snapshot(user), None
    if not user:
        raise Problem('登录已到期，请重新登录。', 401)
    space, member = user['space'], user['member']
    if member == SOLO_SALES or data.get('actor', user['name']) != user['name']:
        raise Problem('请确认当前账号和操作权限，刷新后再试。', 403)
    if action == 'invite' and not member:
        who = data['member']
        if not any(p['id'] == who for p in json.loads(user['state'])['people']):
            raise Problem('请先保存该成员。')
        if db.execute('select 1 from users where member=? and space=?', (who, space)).fetchone():
            raise Problem('该席位已经绑定账号。')
        code = secrets.token_urlsafe(12)
        db.execute('delete from invites where member=? and space=?', (who, space))
        db.execute('insert into invites values(?,?,?,?)', (digest(code), space, who, time.time()+86400))
        return {'code': code}, None
    if action == 'save' and not member:
        state = data['state']
        if not isinstance(state, dict) or not all(isinstance(state.get(k), list)
                for k in ['projects','people','tasks','events','zones','teams']):
            raise Problem('请检查工作区数据。')
        if len({p['id'] for p in state['people']}) != len(state['people']):
            raise Problem('成员编号重复。')
    elif action in ('respond', 'claim') and member:
        state = json.loads(user['state'])
        person = next(p for p in state['people'] if p['id'] == member)
        if action == 'respond':
            task = next((t for t in state['tasks'] if t['id'] == data['id'] and t['who'] == member), None)
            if not task or data['status'] not in ('待处理','跟进中','待协调','已完成'):
                raise Problem('只能反馈自己负责的任务。', 403)
            task.update(status=data['status'], feedback=str(data['feedback']).strip()[:400])
        else:
            project = next((p for p in state['projects'] if p['id'] == data['id']), None)
            if not person['lead'] or not project or project['closed']:
                raise Problem('仅组长可认领进行中的项目。', 403)
            project['confirmed'][person['g']] = True
    else:
        raise Problem('当前账号没有该权限。', 403)
    if data.get('rev') != user['rev']:
        raise Problem('其他成员已更新数据，请刷新后再修改。', 409)
    payload = json.dumps(state, ensure_ascii=False, allow_nan=False)
    if len(payload.encode()) > 2_500_000:
        raise Problem('工作区过大，请减少导入内容。')
    db.execute('update workspaces set rev=rev+1,state=? where id=?', (payload, space))
    return snapshot(get_session(db, token)), None


class CityHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Cache-Control', 'no-store' if self.path.startswith('/api/') else 'no-cache')
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)

    def same_site(self):
        host = self.headers.get('Host')
        port = self.server.server_port
        return host in ('127.0.0.1:'+str(port), 'localhost:'+str(port)) and \
            self.headers.get('Origin', 'http://'+host) == 'http://'+host and \
            self.headers.get('Sec-Fetch-Site', 'same-origin') == 'same-origin'

    def do_POST(self):
        token = None
        code = 200
        try:
            if not self.same_site() or self.headers.get('X-BizPilot') != 'city' or self.headers.get_content_type() != 'application/json':
                raise Problem('只接受本机工作台请求。', 403)
            action = urlsplit(self.path).path.removeprefix('/api/city/')
            if self.path != '/api/city/'+action:
                raise Problem('地址不存在。', 404)
            length = int(self.headers.get('Content-Length', 0))
            if not 0 < length <= (7_000_000 if action == 'extract' else 3_000_000):
                raise Problem('文件或数据过大。')
            body = json.loads(self.rfile.read(length))
            cookies = SimpleCookie(self.headers.get('Cookie',''))
            previous = cookies[COOKIE].value if COOKIE in cookies else ''
            with closing(sqlite3.connect(self.server.workspace, timeout=5)) as db, db:
                db.row_factory = sqlite3.Row
                db.execute('BEGIN IMMEDIATE')
                result, token = dispatch(db, previous, action, body)
        except Problem as e:
            code, result = e.code, {'error': str(e)}
        except Exception:
            code, result = 400, {'error': '无法处理数据，请检查文件或表单内容。'}
        data = json.dumps(result, ensure_ascii=False).encode()
        self.send_response(code)
        if token is not None:
            self.send_header('Set-Cookie', f'{COOKIE}={token}; HttpOnly; Path=/api/city/; SameSite=Strict; Max-Age={TTL if token else 0}')
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)
