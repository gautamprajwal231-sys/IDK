import os
import jwt
from fastapi import Header, HTTPException
from jwt import PyJWKClient

_jwks = PyJWKClient(os.environ["SUPABASE_URL"] + "/auth/v1/.well-known/jwks.json") if os.getenv("SUPABASE_URL") else None

def current_user(authorization: str = Header(None)) -> str:
    """Verifies the Supabase JWT and returns the user id. The id never comes from the request body."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Missing token")
    token = authorization[7:]
    try:
        alg = jwt.get_unverified_header(token)["alg"]
        key = os.environ["SUPABASE_JWT_SECRET"] if alg == "HS256" else _jwks.get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=[alg], audience="authenticated")["sub"]
    except Exception:
        raise HTTPException(401, "Invalid token")
