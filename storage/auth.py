import re
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, field_validator
from storage import db

router=APIRouter(prefix='/api/auth',tags=['authentication'])
bearer=HTTPBearer(auto_error=False)
class Login(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=1,max_length=128)
    @field_validator('email')
    @classmethod
    def email_format(cls,value):
        value=value.strip().lower()
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',value): raise ValueError('Invalid email')
        return value
class Register(Login):
    name: str = Field(min_length=1,max_length=100)
    password: str = Field(min_length=12,max_length=128)
    @field_validator('name')
    @classmethod
    def name_format(cls,value):
        if not value.strip(): raise ValueError('Name cannot be blank')
        return value.strip()

def credentials(auth: HTTPAuthorizationCredentials | None=Depends(bearer)):
    if not auth or len(auth.credentials)>256: raise HTTPException(401,'Authentication required',headers={'WWW-Authenticate':'Bearer'})
    user=db.session_user(auth.credentials)
    if not user: raise HTTPException(401,'Session expired or invalid',headers={'WWW-Authenticate':'Bearer'})
    return user,auth.credentials

def current_user(session=Depends(credentials)): return session[0]

@router.post('/register',status_code=201)
def register(request:Register):
    try: user=db.create_user(request.email,request.name,request.password)
    except db.Conflict as e: raise HTTPException(409,str(e)) from e
    return {'user':user,'access_token':db.issue_session(user['id']),'token_type':'bearer'}

@router.post('/login')
def login(request:Login):
    try: user=db.authenticate(request.email,request.password)
    except db.Conflict as e: raise HTTPException(429,str(e)) from e
    if not user: raise HTTPException(401,'Invalid email or password')
    return {'user':user,'access_token':db.issue_session(user['id']),'token_type':'bearer'}

@router.get('/me')
def me(user=Depends(current_user)): return user

@router.post('/logout')
def logout(session=Depends(credentials)):
    db.revoke_session(session[1]); return {'ok':True}
