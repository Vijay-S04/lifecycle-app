# ♻️ Smart Verified Electronic Product Lifecycle Management System (EPLMS)

A full-stack web application that acts as a **digital mediator platform** for buying, selling, verifying, refurbishing, and recycling electronic products responsibly.

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js 18, React Router v6, Axios, React Toastify |
| Backend | Node.js, Express.js |
| Database | MongoDB (via Mongoose) — compatible with MongoDB Compass |
| Auth | JWT (JSON Web Tokens) + bcryptjs |
| File Upload | Multer (local disk storage) |
| API | RESTful APIs with role-based middleware |

---

## 📁 Project Structure

```
lifecycle-app/
├── backend/
│   ├── server.js              # Entry point
│   ├── .env.example           # Environment variables template
│   ├── package.json
│   ├── config/
│   ├── models/
│   │   ├── User.js            # All 5 roles
│   │   ├── Product.js         # With lifecycle logic
│   │   ├── TechnicianReport.js
│   │   ├── Negotiation.js     # Chat + offers
│   │   ├── ServiceRequest.js  # Refurbish/Recycle
│   │   ├── Review.js          # Trust score
│   │   └── AdminLog.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── products.js
│   │   ├── technician.js
│   │   ├── negotiations.js
│   │   ├── serviceRequests.js
│   │   ├── admin.js
│   │   └── reviews.js
│   ├── middleware/
│   │   ├── auth.js            # JWT protect + authorize + requireApproved
│   │   └── upload.js          # Multer image handler
│   └── utils/
│       └── generateToken.js
│
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── App.js             # Router + protected routes
    │   ├── index.js
    │   ├── context/
    │   │   └── AuthContext.js  # Global auth state
    │   ├── pages/
    │   │   ├── Login.js
    │   │   ├── Register.js
    │   │   ├── SellerDashboard.js
    │   │   ├── BuyerDashboard.js
    │   │   ├── TechnicianDashboard.js
    │   │   ├── ServicePartnerDashboard.js
    │   │   ├── AdminDashboard.js
    │   │   ├── ProductDetail.js
    │   │   └── NegotiationPage.js
    │   ├── components/
    │   │   └── common/
    │   │       ├── Sidebar.js
    │   │       └── StatusBadge.js
    │   └── styles/
    │       └── global.css
    └── package.json
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v16+ ([nodejs.org](https://nodejs.org))
- **MongoDB** running locally on port 27017 ([mongodb.com](https://www.mongodb.com/try/download/community))
- **MongoDB Compass** (optional, for GUI)

---

### Step 1 — Clone / Extract the project

```bash
# If cloned from git:
git clone <repo-url>
cd lifecycle-app

# Or just extract the ZIP and open the folder
```

---

### Step 2 — Setup Backend

```bash
cd backend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
# Edit .env if needed (defaults work for local development)

# Start backend server
npm run dev
# OR: npm start
```

Backend will start at: **http://localhost:5000**

---

### Step 3 — Seed the Admin Account

After the backend is running, open your browser or use curl/Postman:

```
POST http://localhost:5000/api/auth/seed-admin
```

This creates the default admin account:
- **Email:** `admin@lifecycle.com`
- **Password:** `Admin@123`

---

### Step 4 — Setup Frontend

```bash
# In a NEW terminal
cd frontend

# Install dependencies
npm install

# Start React dev server
npm start
```

Frontend will open at: **http://localhost:3000**

---

### Step 5 — Connect MongoDB Compass

1. Open MongoDB Compass
2. Connect using: `mongodb://127.0.0.1:27017`
3. Open database: **`lifecycle_db`**
4. Collections will auto-create when users register and products are added

---

## 👥 User Roles & Test Flow

### 🔑 Default Admin Login
```
Email: admin@lifecycle.com
Password: Admin@123
```

### 📋 Typical Usage Flow

1. **Register as Seller** → Add product → Request verification
2. **Register as Technician** → Admin approves → Get auto-assigned → Upload report → Submit
3. **Register as Buyer** → Browse verified products → Make offer → Chat/negotiate
4. **Register as Service Partner** → Admin approves → Accept refurbish/recycle requests
5. **Admin** → Approve users, monitor all activity, view logs

---

## 🔄 Lifecycle Decision Logic

The system **automatically determines** what happens to a product:

| Condition | Age | Decision |
|---|---|---|
| Excellent / Good | ≤ 5 years | ✅ **Resale** |
| Fair | Any | 🔧 **Refurbish** |
| Good | 5–7 years | 🔧 **Refurbish** |
| Poor | Any | ♻️ **Recycle** |
| Any | > 7 years | ♻️ **Recycle** |

> Products older than 7 years are **automatically restricted from resale**.

---

## 📡 API Endpoints Reference

### Auth
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Protected |
| POST | `/api/auth/seed-admin` | Public (run once) |

### Products
| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/products` | Buyer, Admin |
| GET | `/api/products/my` | Seller |
| GET | `/api/products/:id` | All |
| POST | `/api/products` | Seller |
| PUT | `/api/products/:id/request-verification` | Seller |
| PUT | `/api/products/:id/mark-sold` | Seller |
| PUT | `/api/products/:id/confirm-deal` | Buyer |

### Technician
| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/technician/assignments` | Technician |
| POST | `/api/technician/report/:productId` | Technician |
| PUT | `/api/technician/report/:productId/submit` | Technician |

### Negotiations
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/negotiations/start` | Buyer |
| GET | `/api/negotiations/my` | Buyer, Seller |
| GET | `/api/negotiations/:id` | Buyer, Seller |
| POST | `/api/negotiations/:id/message` | Buyer, Seller |
| PUT | `/api/negotiations/:id/accept` | Seller |
| PUT | `/api/negotiations/:id/reject` | Seller |

### Service Partner
| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/service/available` | Service Partner |
| GET | `/api/service/my` | Service Partner |
| PUT | `/api/service/:id/accept` | Service Partner |
| PUT | `/api/service/:id/update-refurbish` | Service Partner |
| PUT | `/api/service/:id/complete-refurbish` | Service Partner |
| PUT | `/api/service/:id/upload-recycle` | Service Partner |

### Admin
| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/admin/stats` | Admin |
| GET | `/api/admin/users` | Admin |
| GET | `/api/admin/pending-approvals` | Admin |
| PUT | `/api/admin/approve/:userId` | Admin |
| PUT | `/api/admin/reject/:userId` | Admin |
| PUT | `/api/admin/block/:userId` | Admin |
| GET | `/api/admin/products` | Admin |
| GET | `/api/admin/service-requests` | Admin |
| GET | `/api/admin/logs` | Admin |

### Reviews
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/reviews` | Buyer, Seller |
| GET | `/api/reviews/technician/:id` | All |

---

## 🔐 Security Features

- JWT authentication with expiry
- Bcrypt password hashing (salt rounds: 12)
- Role-based access control (RBAC)
- Admin approval gate for technicians & service partners
- Account blocking by admin
- File type validation (images only)
- File size limit (5MB)
- Input validation via express-validator

---

## 📦 Database Collections (MongoDB)

| Collection | Description |
|---|---|
| `users` | All roles: seller, buyer, technician, service_partner, admin |
| `products` | Product listings with lifecycle status |
| `technicianreports` | Inspection reports by technicians |
| `negotiations` | Chat messages, offers, counter-offers |
| `servicerequests` | Refurbish / Recycle requests |
| `reviews` | Technician ratings from buyers/sellers |
| `adminlogs` | Admin action audit trail |

---

## ⚠️ Important Notes

1. **Platform is a mediator only** — no physical storage of products
2. **Technician auto-assignment** — sellers cannot choose; system assigns based on workload
3. **Age restriction** — products > 7 years old are automatically routed to recycle
4. **Approval required** — technicians and service partners need admin approval before accessing features
5. **Images** are stored in `backend/uploads/` folder

---

## 🛠️ Troubleshooting

| Issue | Fix |
|---|---|
| MongoDB connection error | Ensure MongoDB service is running: `mongod` or via system services |
| Port already in use | Change PORT in `.env` |
| CORS error | Ensure frontend proxy points to `http://localhost:5000` |
| Image not showing | Ensure `backend/uploads/` folder exists and backend is running |
| Admin not found | Run the seed-admin endpoint once |

---

## 📝 Environment Variables (.env)

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/lifecycle_db
JWT_SECRET=your_super_secret_jwt_key_change_in_production
JWT_EXPIRE=7d
NODE_ENV=development
UPLOAD_PATH=uploads/
MAX_FILE_SIZE=5242880
```

---

*Built with ❤️ — Smart Verified EPLMS v1.0*
