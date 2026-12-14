
from fastapi import FastAPI, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import Literal
from datetime import date
from decimal import Decimal
from fastapi.middleware.cors import CORSMiddleware

from database import SessionLocal
from models import Transaction, User, MonthlyBudget, CategoryBudget
from auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user
)


app = FastAPI(
    title="RupeeFlow API",
    description="Expense Tracker with User Authentication",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Database session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Signup input
class SignupRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=256)

# Login input
class LoginRequest(BaseModel):
    email: str
    password: str


# Transaction input
class TransactionCreate(BaseModel):
    type: Literal["income", "expense"]
    amount: Decimal = Field(gt=0)
    category: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=200)
    date: date

class MonthlyBudgetRequest(BaseModel):
    total_amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)


class CategoryBudgetRequest(BaseModel):
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


# Format transaction
def format_transaction(transaction):
    return {
        "id": transaction.id,
        "type": transaction.type,
        "amount": float(transaction.amount),
        "category": transaction.category,
        "description": transaction.description,
        "date": transaction.date.isoformat(),
       "createdAt": transaction.created_at.isoformat()
    }


# Home
@app.get("/")
def home():
    return {
        "message": "Welcome to RupeeFlow API!",
        "status": "Running successfully"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "RupeeFlow"
    }



# SIGNUP
@app.post("/signup", status_code=201)
def signup(
    data: SignupRequest,
    db: Session = Depends(get_db)
):
    full_name = data.full_name.strip()
    email = data.email.strip().lower()

    if len(full_name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid full name."
        )

    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address."
        )

    existing_user = db.query(User).filter(
        User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists."
        )

    try:
        hashed_password = hash_password(data.password)
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    new_user = User(
        full_name=full_name,
        email=email,
        hashed_password=hashed_password
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists."
        )

    return {
        "message": "Account created successfully!",
        "user": {
            "id": new_user.id,
            "full_name": new_user.full_name,
            "email": new_user.email
        }
    }



# LOGIN
@app.post("/login")
def login(
    data: LoginRequest,
    db: Session = Depends(get_db)
):
    email = data.email.strip().lower()

    user = db.query(User).filter(
        User.email == email
    ).first()

    if not user or not verify_password(
        data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password."
        )

    token = create_access_token(user.id)

    return {
        "message": "Login successful!",
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email
        }
    }


# CURRENT USER
@app.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email
    }


# ADD TRANSACTION
@app.post("/transactions", status_code=201)
def add_transaction(
    transaction: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    new_transaction = Transaction(
        user_id=current_user.id,
        type=transaction.type,
        amount=transaction.amount,
        category=transaction.category,
        description=transaction.description,
        date=transaction.date
    )

    db.add(new_transaction)
    db.commit()
    db.refresh(new_transaction)

    return {
        "message": "Transaction added successfully",
        "transaction": format_transaction(new_transaction)
    }


# GET TRANSACTIONS
@app.get("/transactions")
def get_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    transactions = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id)
        .order_by(Transaction.date.desc())
        .all()
    )

    return {
        "total": len(transactions),
        "transactions": [
            format_transaction(transaction)
            for transaction in transactions
        ]
    }


# UPDATE TRANSACTION
@app.put("/transactions/{transaction_id}")
def update_transaction(
    transaction_id: str,
    transaction_data: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    transaction = (
        db.query(Transaction)
        .filter(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id
        )
        .first()
    )

    if transaction is None:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    transaction.type = transaction_data.type
    transaction.amount = transaction_data.amount
    transaction.category = transaction_data.category
    transaction.description = transaction_data.description
    transaction.date = transaction_data.date

    db.commit()
    db.refresh(transaction)

    return {
        "message": "Transaction updated successfully",
        "transaction": format_transaction(transaction)
    }


# DELETE TRANSACTION
@app.delete("/transactions/{transaction_id}")
def delete_transaction(
    transaction_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    transaction = (
        db.query(Transaction)
        .filter(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id
        )
        .first()
    )

    if transaction is None:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    db.delete(transaction)
    db.commit()

    return {
        "message": "Transaction deleted successfully",
        "deleted_id": transaction_id
    }

# ==========================
# BUDGET ENDPOINTS
# ==========================

def validate_month_key(month_key: str):
    try:
        if (
            len(month_key) != 7
            or month_key[4] != "-"
            or not month_key[:4].isdigit()
            or not month_key[5:].isdigit()
            or not 1 <= int(month_key[5:]) <= 12
        ):
            raise ValueError()

    except (ValueError, TypeError):
        raise HTTPException(
            status_code=400,
            detail="Invalid month format. Use YYYY-MM."
        )


def get_user_monthly_budget(db, user_id, month_key):
    return (
        db.query(MonthlyBudget)
        .filter(
            MonthlyBudget.user_id == user_id,
            MonthlyBudget.month_key == month_key
        )
        .first()
    )


# GET ALL BUDGETS
@app.get("/budgets")
def get_budgets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    monthly_budgets = (
        db.query(MonthlyBudget)
        .filter(MonthlyBudget.user_id == current_user.id)
        .all()
    )

    result = {}

    for monthly in monthly_budgets:
        categories = (
            db.query(CategoryBudget)
            .filter(CategoryBudget.monthly_budget_id == monthly.id)
            .all()
        )

        result[monthly.month_key] = {
            "total": float(monthly.total_amount),
            "categories": {
                category.category: float(category.amount)
                for category in categories
            }
        }

    return {"budgets": result}


# CREATE OR UPDATE MONTHLY BUDGET
@app.put("/budgets/{month_key}")
def save_monthly_budget(
    month_key: str,
    data: MonthlyBudgetRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    validate_month_key(month_key)

    budget = get_user_monthly_budget(
        db, current_user.id, month_key
    )

    if budget is None:
        budget = MonthlyBudget(
            user_id=current_user.id,
            month_key=month_key,
            total_amount=data.total_amount
        )
        db.add(budget)
    else:
        budget.total_amount = data.total_amount

    db.commit()
    db.refresh(budget)

    return {
        "message": "Monthly budget saved successfully.",
        "month_key": budget.month_key,
        "total": float(budget.total_amount)
    }


# CREATE OR UPDATE CATEGORY BUDGET
@app.put("/budgets/{month_key}/categories/{category}")
def save_category_budget(
    month_key: str,
    category: str,
    data: CategoryBudgetRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    validate_month_key(month_key)

    allowed_categories = {
        "Food", "Transport", "Rent", "Utilities", "Shopping",
        "Entertainment", "Healthcare", "Education", "Travel", "Other"
    }

    if category not in allowed_categories:
        raise HTTPException(
            status_code=400,
            detail="Invalid expense category."
        )

    monthly = get_user_monthly_budget(
        db, current_user.id, month_key
    )

    if monthly is None:
        monthly = MonthlyBudget(
            user_id=current_user.id,
            month_key=month_key,
            total_amount=0
        )
        db.add(monthly)
        db.flush()

    category_budget = (
        db.query(CategoryBudget)
        .filter(
            CategoryBudget.monthly_budget_id == monthly.id,
            CategoryBudget.category == category
        )
        .first()
    )

    if category_budget is None:
        category_budget = CategoryBudget(
            monthly_budget_id=monthly.id,
            category=category,
            amount=data.amount
        )
        db.add(category_budget)
    else:
        category_budget.amount = data.amount

    db.commit()

    return {
        "message": "Category budget saved successfully.",
        "month_key": month_key,
        "category": category,
        "amount": float(data.amount)
    }


# DELETE MONTHLY BUDGET LIMIT
@app.delete("/budgets/{month_key}")
def delete_monthly_budget(
    month_key: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    validate_month_key(month_key)

    monthly = get_user_monthly_budget(
        db, current_user.id, month_key
    )

    if monthly is None:
        raise HTTPException(
            status_code=404,
            detail="Monthly budget not found."
        )

    monthly.total_amount = 0

    category_count = (
        db.query(CategoryBudget)
        .filter(CategoryBudget.monthly_budget_id == monthly.id)
        .count()
    )

    if category_count == 0:
        db.delete(monthly)

    db.commit()

    return {"message": "Monthly budget limit deleted successfully."}


# DELETE CATEGORY BUDGET
@app.delete("/budgets/{month_key}/categories/{category}")
def delete_category_budget(
    month_key: str,
    category: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    validate_month_key(month_key)

    monthly = get_user_monthly_budget(
        db, current_user.id, month_key
    )

    if monthly is None:
        raise HTTPException(
            status_code=404,
            detail="Monthly budget not found."
        )

    category_budget = (
        db.query(CategoryBudget)
        .filter(
            CategoryBudget.monthly_budget_id == monthly.id,
            CategoryBudget.category == category
        )
        .first()
    )

    if category_budget is None:
        raise HTTPException(
            status_code=404,
            detail="Category budget not found."
        )

    db.delete(category_budget)
    db.flush()

    remaining_categories = (
        db.query(CategoryBudget)
        .filter(CategoryBudget.monthly_budget_id == monthly.id)
        .count()
    )

    if monthly.total_amount == 0 and remaining_categories == 0:
        db.delete(monthly)

    db.commit()

    return {"message": "Category budget deleted successfully."}
