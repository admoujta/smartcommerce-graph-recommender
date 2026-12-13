import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request, Response, Security
from fastapi.security import APIKeyCookie
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from backend.api.dependencies import Databases
from backend.shop.models import Account, AccountUpdate, Credentials, Registration, Role

COOKIE = "smartcommerce_session"
SESSION_SECONDS = 8 * 60 * 60
cookie = APIKeyCookie(name=COOKIE, auto_error=False)


def hash_password(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=1, maxmem=64 * 1024 * 1024)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class AuthRepository:
    def __init__(self, databases: Databases):
        self.db = databases.shop_documents

    def create(
        self, registration: Registration, role: Role = "customer", academic_customer_id: str | None = None,
    ) -> Account:
        salt = secrets.token_bytes(16)
        account = Account(
            account_id=f"SA{secrets.token_hex(12)}", name=registration.name, email=registration.email,
            role=role, active=True, academic_customer_id=academic_customer_id,
        )
        try:
            self.db.accounts.insert_one({
                "_id": account.email,
                **account.model_dump(),
                "salt": salt,
                "password_hash": hash_password(registration.password, salt),
            })
        except DuplicateKeyError:
            raise HTTPException(409, "An account already exists for this email") from None
        return account

    def verify(self, credentials: Credentials) -> Account:
        row = self.db.accounts.find_one({"_id": credentials.email})
        salt = row["salt"] if row else bytes(16)
        derived = hash_password(credentials.password, salt)
        if not row or not secrets.compare_digest(derived, row["password_hash"]) or not row["active"]:
            raise HTTPException(401, "Email or password is incorrect, or the account is unavailable")
        return Account.model_validate(row)

    def start_session(self, account: Account, response: Response, secure: bool, previous: str | None) -> None:
        self.db.sessions.create_index("expires_at", expireAfterSeconds=0)
        if previous:
            self.db.sessions.delete_one({"_id": token_hash(previous)})
        token = secrets.token_urlsafe(32)
        self.db.sessions.insert_one({
            "_id": token_hash(token),
            "email": account.email,
            "expires_at": datetime.now(timezone.utc) + timedelta(seconds=SESSION_SECONDS),
        })
        response.set_cookie(COOKIE, token, httponly=True, secure=secure, samesite="lax", max_age=SESSION_SECONDS)

    def end_session(self, response: Response, token: str | None, secure: bool) -> None:
        if token:
            self.db.sessions.delete_one({"_id": token_hash(token)})
        response.delete_cookie(COOKIE, httponly=True, secure=secure, samesite="lax")

    def account_for(self, token: str) -> Account:
        session = self.db.sessions.find_one({
            "_id": token_hash(token), "expires_at": {"$gt": datetime.now(timezone.utc)},
        })
        row = self.db.accounts.find_one({"_id": session["email"], "active": True}) if session else None
        if not row:
            raise HTTPException(401, "Sign in to continue")
        return Account.model_validate(row)

    def update_customer(self, account_id: str, updates: AccountUpdate) -> Account:
        row = self.db.accounts.find_one_and_update(
            {"account_id": account_id, "role": "customer"},
            {"$set": updates.model_dump()},
            return_document=ReturnDocument.AFTER,
        )
        if not row:
            raise HTTPException(404, "Shopper account not found")
        if not updates.active:
            self.db.sessions.delete_many({"email": row["email"]})
        return Account.model_validate(row)


def auth_repository(databases: Databases) -> AuthRepository:
    return AuthRepository(databases)


Auth = Annotated[AuthRepository, Depends(auth_repository)]
Token = Annotated[str | None, Security(cookie)]


def current_account(token: Token, databases: Databases) -> Account:
    if not token:
        raise HTTPException(401, "Sign in to continue")
    return AuthRepository(databases).account_for(token)


SignedIn = Annotated[Account, Depends(current_account)]


def administrator(account: SignedIn) -> Account:
    if account.role != "admin":
        raise HTTPException(403, "Administrator access is required")
    return account


def shopper(account: SignedIn) -> Account:
    if account.role != "customer":
        raise HTTPException(403, "Use a customer account to shop")
    return account


Admin = Annotated[Account, Depends(administrator)]
Shopper = Annotated[Account, Depends(shopper)]


def verified_write(
    request: Request, databases: Databases,
    action_header: Annotated[str | None, Header(alias="X-SmartCommerce-Action")] = None,
) -> None:
    origin = request.headers.get("origin")
    own_origin = f"{request.url.scheme}://{request.url.netloc}"
    if action_header != "1" or (
        origin and origin != own_origin and origin not in databases.settings.cors_origins
    ) or request.headers.get("sec-fetch-site") == "cross-site":
        raise HTTPException(403, "The request must come from the storefront or admin application")
