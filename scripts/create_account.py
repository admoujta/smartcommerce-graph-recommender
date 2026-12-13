"""Provision a local administrator or attach a shopper to a synthetic history."""

from argparse import ArgumentParser
from getpass import getpass
import sys

from fastapi import HTTPException
from pydantic import ValidationError

from backend.config.settings import Settings
from backend.repositories.connections import connect
from backend.shop.auth import AuthRepository
from backend.shop.models import Registration


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--email", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--role", choices=["admin", "customer"], default="admin")
    parser.add_argument("--academic-customer")
    parser.add_argument("--password-stdin", action="store_true")
    args = parser.parse_args()
    if args.academic_customer and args.role != "customer":
        parser.error("An academic profile can only be linked to a shopper")
    password = sys.stdin.readline().rstrip("\n") if args.password_stdin else getpass("Account password: ")
    try:
        registration = Registration(email=args.email, name=args.name, password=password)
    except ValidationError:
        parser.error("Use a valid email, a name of 2–80 characters and a password of 10–128 characters")
    with connect(Settings.from_env()) as databases:
        if args.academic_customer and not databases.documents.customers.find_one(
            {"customer_id": args.academic_customer}, {"_id": 1},
        ):
            parser.error("The academic customer was not found")
        try:
            account = AuthRepository(databases).create(registration, args.role, args.academic_customer)
        except HTTPException as error:
            parser.error(str(error.detail))
        print(f"Created {account.role} account {account.email}.")


if __name__ == "__main__":
    main()
