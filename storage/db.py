"""SQLite persistence. Every dataset and conversation operation is owner scoped."""
import os, sqlite3, json, uuid, time, hashlib, hmac, secrets
from pathlib import Path
from contextlib import contextmanager
from contextvars import ContextVar

DB_PATH = Path(os.getenv('INSYRA_DB_PATH', Path(__file__).resolve().parents[1] / 'storage' / 'insyra.sqlite3'))
OWNER = ContextVar('insyra_owner', default=None)
MAX_UPLOAD = 20 * 1024 * 1024
SESSION_TTL = 7 * 86400
ITERATIONS = 600_000

class NotFound(Exception): pass
class Conflict(Exception): pass

@contextmanager
def db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys=ON')
    try:
        with conn: yield conn
    finally: conn.close()

def init_db():
    with db() as c:
        c.execute('PRAGMA journal_mode=WAL')
        c.executescript('''
        CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS datasets(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, format TEXT NOT NULL, content BLOB NOT NULL, temporary INTEGER NOT NULL DEFAULT 0, metadata TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS dataset_owner ON datasets(owner_id, created_at);
        CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('bi','assistant')), title TEXT NOT NULL, dataset_id TEXT, updated_at INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS conversation_owner ON conversations(owner_id, updated_at);
        CREATE TABLE IF NOT EXISTS turns(id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, dataset_id TEXT, dataset_name TEXT, question TEXT NOT NULL, response TEXT NOT NULL, created_at INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS turn_conversation ON turns(conversation_id,id);
        CREATE TABLE IF NOT EXISTS login_limits(email TEXT PRIMARY KEY, count INTEGER NOT NULL, until_at INTEGER NOT NULL);
        ''')

def password_hash(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, ITERATIONS)
    return f'{salt.hex()}${digest.hex()}'

def verify_password(password, stored):
    try: return hmac.compare_digest(password_hash(password, bytes.fromhex(stored.split('$')[0])), stored)
    except (ValueError, AttributeError): return False

def create_user(email, name, password):
    user = {'id': str(uuid.uuid4()), 'email': email.strip().lower(), 'name': name.strip()}
    try:
        with db() as c: c.execute('INSERT INTO users VALUES(?,?,?,?,?)', (user['id'],user['email'],user['name'],password_hash(password),int(time.time())))
    except sqlite3.IntegrityError as e: raise Conflict('Email already registered') from e
    return user

def authenticate(email, password):
    email = email.strip().lower(); now = int(time.time())
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        c.execute('DELETE FROM login_limits WHERE until_at<=?',(now,))
        limit = c.execute('SELECT count FROM login_limits WHERE email=?',(email,)).fetchone()
        if limit and limit['count'] >= 8: raise Conflict('Too many login attempts. Try again in 15 minutes.')
        c.execute('INSERT INTO login_limits VALUES(?,1,?) ON CONFLICT(email) DO UPDATE SET count=count+1',(email,now+900))
        row = c.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone()
    valid = verify_password(password, row['password_hash'] if row else '00'*16+'$'+'00'*32)
    if not row or not valid: return None
    with db() as c: c.execute('DELETE FROM login_limits WHERE email=?',(email,))
    return {k:row[k] for k in ('id','email','name')}

def token_hash(token): return hashlib.sha256(token.encode()).hexdigest()

def issue_session(user_id):
    token = secrets.token_urlsafe(32); now=int(time.time())
    with db() as c:
        c.execute('DELETE FROM sessions WHERE expires_at<=?',(now,))
        c.execute('INSERT INTO sessions VALUES(?,?,?)',(token_hash(token),user_id,now+SESSION_TTL))
    return token

def session_user(token):
    with db() as c:
        row=c.execute('SELECT u.id,u.email,u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=? AND expires_at>?',(token_hash(token),int(time.time()))).fetchone()
    return dict(row) if row else None

def revoke_session(token):
    with db() as c: c.execute('DELETE FROM sessions WHERE token_hash=?',(token_hash(token),))

@contextmanager
def owner_scope(owner):
    token=OWNER.set(owner)
    try: yield
    finally: OWNER.reset(token)

def scoped_owner():
    owner=OWNER.get()
    if not owner: raise NotFound('No authenticated dataset scope')
    return owner

def save_dataset(owner,name,fmt,content,metadata=None,temporary=False):
    if len(content)>MAX_UPLOAD: raise ValueError('Dataset exceeds 20 MiB')
    dataset_id=str(uuid.uuid4())
    with db() as c: c.execute('INSERT INTO datasets VALUES(?,?,?,?,?,?,?,?)',(dataset_id,owner,name,fmt,content,int(temporary),json.dumps(metadata or {},allow_nan=False),int(time.time())))
    return dataset_id

def datasets(owner):
    with db() as c: rows=c.execute('SELECT id,name,format,length(content) AS size_bytes,temporary,metadata FROM datasets WHERE owner_id=? ORDER BY created_at DESC,rowid DESC',(owner,)).fetchall()
    return [{**json.loads(r['metadata']),**{k:r[k] for k in ('id','name','format','size_bytes')},'temporary':bool(r['temporary'])} for r in rows]

def dataset(owner,dataset_id,content=False):
    columns='id,name,format,content' if content else 'id,name,format'
    with db() as c: row=c.execute(f'SELECT {columns} FROM datasets WHERE owner_id=? AND id=?',(owner,dataset_id)).fetchone()
    if not row: raise NotFound('Dataset not found')
    return dict(row)

def conversation(owner,cid,kind=None):
    with db() as c: row=c.execute('SELECT * FROM conversations WHERE owner_id=? AND id=?',(owner,cid)).fetchone()
    if not row or (kind and row['kind']!=kind): raise NotFound('Conversation not found')
    return dict(row)

def list_conversations(owner,kind=None):
    sql='SELECT id,kind,title,dataset_id,updated_at FROM conversations WHERE owner_id=?'; args=[owner]
    if kind: sql+=' AND kind=?'; args.append(kind)
    with db() as c: return [dict(r) for r in c.execute(sql+' ORDER BY updated_at DESC,rowid DESC',args)]

def prepare_conversation(owner,cid,kind,dataset_id):
    # An absent ID is a new conversation. A collision with another user's ID is rejected.
    with db() as c: row=c.execute('SELECT * FROM conversations WHERE id=?',(cid,)).fetchone()
    if row and (row['owner_id']!=owner or row['kind']!=kind or (kind=='assistant' and row['dataset_id']!=dataset_id)):
        raise NotFound('Conversation not found')
    return bool(row)

def turns(owner,cid,limit=None):
    conversation(owner,cid)
    sql='SELECT t.* FROM turns t JOIN conversations c ON c.id=t.conversation_id WHERE c.owner_id=? AND t.conversation_id=? ORDER BY t.id DESC'; args=[owner,cid]
    if limit is not None: sql+=' LIMIT ?'; args.append(limit)
    with db() as c: rows=c.execute(sql,args).fetchall()
    return [{**dict(r),'response':json.loads(r['response'])} for r in reversed(rows)]

def save_turn(owner,cid,kind,dataset_id,dataset_name,question,response):
    now=int(time.time()); payload=json.dumps(response,ensure_ascii=False,allow_nan=False)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        row=c.execute('SELECT * FROM conversations WHERE id=?',(cid,)).fetchone()
        if row and (row['owner_id']!=owner or row['kind']!=kind or (kind=='assistant' and row['dataset_id']!=dataset_id)): raise NotFound('Conversation not found')
        if not row: c.execute('INSERT INTO conversations VALUES(?,?,?,?,?,?)',(cid,owner,kind,question[:100],dataset_id,now))
        c.execute('INSERT INTO turns(conversation_id,dataset_id,dataset_name,question,response,created_at) VALUES(?,?,?,?,?,?)',(cid,dataset_id,dataset_name,question,payload,now))
        c.execute('UPDATE conversations SET updated_at=?,dataset_id=? WHERE id=? AND owner_id=?',(now,dataset_id,cid,owner))
