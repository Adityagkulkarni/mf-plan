from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import razorpay
import secrets

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 72

# Active sessions store (session_token -> user_id)
active_sessions = {}

razorpay_key_id = os.environ.get('RAZORPAY_KEY_ID', '')
razorpay_key_secret = os.environ.get('RAZORPAY_KEY_SECRET', '')
razorpay_client = None
if razorpay_key_id and razorpay_key_secret:
    razorpay_client = razorpay.Client(auth=(razorpay_key_id, razorpay_key_secret))

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    subscription_expires: Optional[datetime] = None
    session_token: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class FloorPlan(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    grid_data: Dict[str, Any]
    thumbnail: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class FloorPlanCreate(BaseModel):
    name: str
    grid_data: Dict[str, Any]
    thumbnail: Optional[str] = None

class FloorPlanUpdate(BaseModel):
    name: Optional[str] = None
    grid_data: Optional[Dict[str, Any]] = None
    thumbnail: Optional[str] = None

class FloorPlanCopy(BaseModel):
    source_id: str
    new_name: str

class PaymentOrder(BaseModel):
    amount: int
    days: int

class PaymentVerify(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    days: int

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_jwt_token(user_id: str, session_token: str) -> str:
    payload = {
        'user_id': user_id,
        'session_token': session_token,
        'exp': datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get('user_id')
        session_token = payload.get('session_token')
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        # Check if session is still valid (single device enforcement)
        # Only enforce if user has a session_token set and it doesn't match
        stored_session = user.get('session_token')
        if stored_session and session_token and stored_session != session_token:
            raise HTTPException(status_code=401, detail="Session expired. You logged in from another device.")
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def check_subscription(user: User) -> bool:
    if not user.subscription_expires:
        return False
    return datetime.now(timezone.utc) < user.subscription_expires

@api_router.post("/auth/register", response_model=dict)
async def register(user_data: UserCreate):
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_pw = hash_password(user_data.password)
    session_token = secrets.token_urlsafe(32)
    user = User(email=user_data.email, name=user_data.name, subscription_expires=None, session_token=session_token)
    user_doc = user.model_dump()
    user_doc['created_at'] = user_doc['created_at'].isoformat()
    if user_doc['subscription_expires']:
        user_doc['subscription_expires'] = user_doc['subscription_expires'].isoformat()
    user_doc['password'] = hashed_pw
    
    await db.users.insert_one(user_doc)
    token = create_jwt_token(user.id, session_token)
    
    return {"token": token, "user": user.model_dump()}

@api_router.post("/auth/login", response_model=dict)
async def login(credentials: UserLogin):
    user_doc = await db.users.find_one({"email": credentials.email})
    if not user_doc or not verify_password(credentials.password, user_doc['password']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Generate new session token (invalidates other sessions)
    session_token = secrets.token_urlsafe(32)
    await db.users.update_one(
        {"email": credentials.email},
        {"$set": {"session_token": session_token}}
    )
    
    user = User(**{k: v for k, v in user_doc.items() if k != 'password'})
    user.session_token = session_token
    token = create_jwt_token(user.id, session_token)
    
    return {"token": token, "user": user.model_dump(), "has_active_subscription": check_subscription(user)}

@api_router.get("/auth/me", response_model=dict)
async def get_me(current_user: User = Depends(get_current_user)):
    return {**current_user.model_dump(), "has_active_subscription": check_subscription(current_user)}

@api_router.post("/payments/create-order", response_model=dict)
async def create_payment_order(order_data: PaymentOrder, current_user: User = Depends(get_current_user)):
    if not razorpay_client:
        raise HTTPException(status_code=500, detail="Payment gateway not configured")
    
    try:
        razorpay_order = razorpay_client.order.create({
            "amount": order_data.amount,
            "currency": "INR",
            "payment_capture": 1
        })
        
        order_doc = {
            "id": str(uuid.uuid4()),
            "user_id": current_user.id,
            "razorpay_order_id": razorpay_order["id"],
            "amount": order_data.amount,
            "days": order_data.days,
            "status": "created",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.payment_orders.insert_one(order_doc)
        
        return {
            "order_id": razorpay_order["id"],
            "amount": razorpay_order["amount"],
            "currency": razorpay_order["currency"],
            "key_id": razorpay_key_id
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/payments/verify", response_model=dict)
async def verify_payment(payment_data: PaymentVerify, current_user: User = Depends(get_current_user)):
    if not razorpay_client:
        raise HTTPException(status_code=500, detail="Payment gateway not configured")
    
    try:
        params_dict = {
            'razorpay_order_id': payment_data.razorpay_order_id,
            'razorpay_payment_id': payment_data.razorpay_payment_id,
            'razorpay_signature': payment_data.razorpay_signature
        }
        razorpay_client.utility.verify_payment_signature(params_dict)
        
        current_expiry = current_user.subscription_expires
        if current_expiry and current_expiry > datetime.now(timezone.utc):
            new_expiry = current_expiry + timedelta(days=payment_data.days)
        else:
            new_expiry = datetime.now(timezone.utc) + timedelta(days=payment_data.days)
        
        await db.users.update_one(
            {"id": current_user.id},
            {"$set": {"subscription_expires": new_expiry.isoformat()}}
        )
        
        await db.payment_orders.update_one(
            {"razorpay_order_id": payment_data.razorpay_order_id},
            {"$set": {"status": "completed", "razorpay_payment_id": payment_data.razorpay_payment_id}}
        )
        
        return {"success": True, "subscription_expires": new_expiry.isoformat()}
    except Exception as e:
        raise HTTPException(status_code=400, detail="Payment verification failed")

@api_router.post("/floorplans", response_model=FloorPlan)
async def create_floorplan(floorplan_data: FloorPlanCreate, current_user: User = Depends(get_current_user)):
    if not check_subscription(current_user):
        raise HTTPException(status_code=403, detail="Active subscription required")
    
    floorplan = FloorPlan(user_id=current_user.id, **floorplan_data.model_dump())
    floorplan_doc = floorplan.model_dump()
    floorplan_doc['created_at'] = floorplan_doc['created_at'].isoformat()
    floorplan_doc['updated_at'] = floorplan_doc['updated_at'].isoformat()
    
    await db.floorplans.insert_one(floorplan_doc)
    
    return floorplan

@api_router.get("/floorplans", response_model=List[FloorPlan])
async def get_floorplans(search: Optional[str] = None, current_user: User = Depends(get_current_user)):
    query = {"user_id": current_user.id}
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
    
    floorplans = await db.floorplans.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    for fp in floorplans:
        if isinstance(fp['created_at'], str):
            fp['created_at'] = datetime.fromisoformat(fp['created_at'])
        if isinstance(fp['updated_at'], str):
            fp['updated_at'] = datetime.fromisoformat(fp['updated_at'])
    return floorplans

@api_router.get("/floorplans/{floorplan_id}", response_model=FloorPlan)
async def get_floorplan(floorplan_id: str, current_user: User = Depends(get_current_user)):
    floorplan = await db.floorplans.find_one({"id": floorplan_id, "user_id": current_user.id}, {"_id": 0})
    if not floorplan:
        raise HTTPException(status_code=404, detail="Floor plan not found")
    if isinstance(floorplan['created_at'], str):
        floorplan['created_at'] = datetime.fromisoformat(floorplan['created_at'])
    if isinstance(floorplan['updated_at'], str):
        floorplan['updated_at'] = datetime.fromisoformat(floorplan['updated_at'])
    return FloorPlan(**floorplan)

@api_router.put("/floorplans/{floorplan_id}", response_model=FloorPlan)
async def update_floorplan(floorplan_id: str, floorplan_data: FloorPlanUpdate, current_user: User = Depends(get_current_user)):
    if not check_subscription(current_user):
        raise HTTPException(status_code=403, detail="Active subscription required")
    
    floorplan = await db.floorplans.find_one({"id": floorplan_id, "user_id": current_user.id}, {"_id": 0})
    if not floorplan:
        raise HTTPException(status_code=404, detail="Floor plan not found")
    
    update_data = {k: v for k, v in floorplan_data.model_dump().items() if v is not None}
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.floorplans.update_one({"id": floorplan_id}, {"$set": update_data})
    
    updated_floorplan = await db.floorplans.find_one({"id": floorplan_id}, {"_id": 0})
    if isinstance(updated_floorplan['created_at'], str):
        updated_floorplan['created_at'] = datetime.fromisoformat(updated_floorplan['created_at'])
    if isinstance(updated_floorplan['updated_at'], str):
        updated_floorplan['updated_at'] = datetime.fromisoformat(updated_floorplan['updated_at'])
    return FloorPlan(**updated_floorplan)

@api_router.post("/floorplans/copy", response_model=FloorPlan)
async def copy_floorplan(copy_data: FloorPlanCopy, current_user: User = Depends(get_current_user)):
    if not check_subscription(current_user):
        raise HTTPException(status_code=403, detail="Active subscription required")
    
    source = await db.floorplans.find_one({"id": copy_data.source_id, "user_id": current_user.id}, {"_id": 0})
    if not source:
        raise HTTPException(status_code=404, detail="Source floor plan not found")
    
    new_floorplan = FloorPlan(
        user_id=current_user.id,
        name=copy_data.new_name,
        grid_data=source['grid_data'],
        thumbnail=source.get('thumbnail')
    )
    floorplan_doc = new_floorplan.model_dump()
    floorplan_doc['created_at'] = floorplan_doc['created_at'].isoformat()
    floorplan_doc['updated_at'] = floorplan_doc['updated_at'].isoformat()
    
    await db.floorplans.insert_one(floorplan_doc)
    
    return new_floorplan

@api_router.delete("/floorplans/{floorplan_id}", response_model=dict)
async def delete_floorplan(floorplan_id: str, current_user: User = Depends(get_current_user)):
    result = await db.floorplans.delete_one({"id": floorplan_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Floor plan not found")
    return {"success": True}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
