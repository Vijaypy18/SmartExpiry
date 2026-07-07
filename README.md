# 🍃 SmartExpiry - Food Waste Management Platform

**SmartExpiry** is an intelligent food waste management platform that helps reduce food waste, save money, and support local businesses. It connects customers with stores and restaurants to discover discounted food items nearing expiry, while providing store owners with AI-powered inventory management and demand forecasting tools.

---

## 📋 Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Installation & Setup](#installation--setup)
- [Project Structure](#project-structure)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Database Schema](#database-schema)
- [Machine Learning Models](#machine-learning-models)
- [UI Components & Tags](#ui-components--tags)
- [Contributing](#contributing)
- [License](#license)

---

## 🎯 Project Overview

**SmartExpiry** is a comprehensive solution designed to:

1. **For Customers**: Discover discounted food items from local stores and restaurants that are nearing their expiry dates
2. **For Store Owners/Partners**: Manage inventory, predict expiry risks, get AI-powered discount recommendations, and track sales
3. **For Admins**: Verify store partners, manage verification requests, and oversee platform operations

The platform uses **Machine Learning** to predict expiry risks and optimize discounts, helping businesses minimize losses while customers save money.

---

## ✨ Key Features

### 🛒 Customer Features
- **Browse Stores & Restaurants**: Search and view discounted items from verified local businesses
- **Product Discovery**: Filter products by category and store type
- **Shopping Cart**: Add items to cart and proceed to checkout
- **Store Details**: View complete store information, pickup times, operating hours
- **Responsive Design**: Seamless shopping experience on desktop and mobile

### 👨‍💼 Partner/Store Owner Features
- **Inventory Management**: Upload and manage inventory in bulk via Excel templates
- **ML-Based Suggestions**: Receive AI-powered discount recommendations for at-risk items
- **Daily Sales Tracking**: Log daily sales to improve forecast accuracy
- **Store Profile Management**: Update store details, operating hours, pickup information
- **Inventory Forecasting**: View inventory suggestions based on historical data
- **Document Verification**: Upload required documents for store verification

### 🛡️ Admin Features
- **Verification Dashboard**: Review and approve/reject store verification requests
- **Request Details**: View submitted documents and store information
- **Admin Notes**: Add notes during verification process
- **Statistics Dashboard**: View platform-wide statistics and metrics

---

## 🛠 Tech Stack

### **Frontend**
| Technology | Version | Purpose |
|-----------|---------|---------|
| **React** | 19.2.0 | UI framework for building interactive interfaces |
| **React Router DOM** | 7.13.0 | Client-side routing for multi-page navigation |
| **Tailwind CSS** | 4.1.18 | Utility-first CSS framework for styling |
| **Lucide React** | 0.562.0 | Icon library for beautiful UI icons |
| **Axios** | 1.13.2 | HTTP client for API communication |
| **Vite** | 7.2.4 | Ultra-fast frontend build tool |
| **Node.js** | 22.x | JavaScript runtime |

### **Backend**
| Technology | Version | Purpose |
|-----------|---------|---------|
| **Python** | 3.x | Programming language |
| **Flask** | 3.1.2 | Web framework for building REST APIs |
| **Flask-CORS** | 6.0.1 | Handle Cross-Origin requests |
| **Flask-JWT-Extended** | 4.7.1 | JWT authentication and authorization |
| **SQLAlchemy** | 2.0.49 | ORM for database interaction |
| **Pydantic** | 2.12.5 | Data validation using Python type annotations |

### **Database**
| Technology | Purpose |
|-----------|---------|
| **PostgreSQL** | Primary relational database for inventory, users, and transactional data |
| **MongoDB** | NoSQL database for flexible document storage (partners, stores, items) |

### **Machine Learning & Analytics**
| Library | Version | Purpose |
|---------|---------|---------|
| **LightGBM** | 4.6.0 | Gradient boosting framework for expiry risk prediction |
| **Scikit-Learn** | 1.8.0 | ML utilities and preprocessing |
| **Prophet** | 1.3.0 | Time-series forecasting for demand prediction |
| **Pandas** | 3.0.2 | Data manipulation and analysis |
| **NumPy** | 2.4.4 | Numerical computing |
| **Matplotlib** | 3.10.9 | Data visualization |

### **Cloud & Storage**
| Service | Purpose |
|---------|---------|
| **Cloudinary** | Cloud-based image and file upload management |

### **Additional Tools**
| Tool | Version | Purpose |
|------|---------|---------|
| **Gunicorn** | 26.0.0 | WSGI application server |
| **APScheduler** | 3.11.2 | Task scheduling for automated jobs |
| **Openpyxl** | 3.1.5 | Excel file handling for inventory uploads |
| **Requests** | 2.33.1 | HTTP library for external API calls |

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     FRONTEND (React)                         │
│  Pages: Home, Auth, Cart, Partner Dashboard, Admin Panel    │
│  Components: Navbar, Cards, Forms, Dropdowns               │
│  Context: AuthContext, CartContext                         │
│  Services: API calls via Axios                             │
└─────────────────────┬───────────────────────────────────────┘
                      │
                      ▼ API Calls (JSON)
┌─────────────────────────────────────────────────────────────┐
│                   BACKEND (Flask/Python)                     │
│                                                               │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │              API Routes (Blueprints)                     │ │
│  │  ├── auth_routes.py       (Login, Register)              │ │
│  │  ├── user_routes.py       (User profiles)                │ │
│  │  ├── store_routes.py      (Store management)             │ │
│  │  ├── item_routes.py       (Product management)           │ │
│  │  ├── cart_routes.py       (Shopping cart)                │ │
│  │  ├── partner_routes.py    (Partner operations)           │ │
│  │  ├── inventory_routes.py  (Inventory upload & ML)        │ │
│  │  └── admin_routes.py      (Admin operations)             │ │
│  └─────────────────────────────────────────────────────────┘ │
│                      │                                       │
│  ┌──────────────────┴──────────────────┬────────────────┐  │
│  ▼                                     ▼                ▼   │
│ Models                           Services            ML      │
│ ├── User.py                      ├── ML Service      ├──── │
│ ├── Store.py                     ├── Inventory       │  feature_engineering.py
│ ├── Product/Item.py              │   Upload          ├──── │
│ ├── Partner.py                   ├── Cloudinary      │  expiry_risk_model.py
│ ├── Cart.py                      ├── Store Sync      ├──── │
│ ├── VerificationRequest.py       └── Sale Pub.       │  demand_forecast.py
│                                                      ├──── │
│                                                      │  discount_optimizer.py
│                                                      └──── │
└─────────────────────────────────────────────────────────────┘
           │                                       │
           ▼ SQL Queries                           ▼
┌────────────────────────┐         ┌─────────────────────────┐
│   PostgreSQL Database   │         │  MongoDB Database       │
│  (Transactions, Inventory,│       │  (Flexible Documents)   │
│   Users, Products)      │         │  (Partners, Stores)     │
└────────────────────────┘         └─────────────────────────┘
```

---

## 💾 Installation & Setup

### Prerequisites
- **Node.js** 22.x (for frontend)
- **Python** 3.8+ (for backend)
- **PostgreSQL** 12+
- **MongoDB** 4.4+
- **Git**

### Backend Setup

1. **Navigate to server directory:**
   ```bash
   cd /Users/vijaypratapyadav/Food_Waste_Management/server
   ```

2. **Create virtual environment:**
   ```bash
   python -m venv venv
   source venv/bin/activate  # macOS/Linux
   # or
   venv\Scripts\activate  # Windows
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables:**
   Create a `.env` file in the server directory:
   ```env
   FLASK_ENV=development
   SECRET_KEY=your-secret-key
   DATABASE_URL=postgresql://user:password@localhost:5432/food_waste_db
   MONGO_URI=mongodb://localhost:27017/smartexpiry
   JWT_SECRET_KEY=your-jwt-secret
   
   # Cloudinary Configuration
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   
   # Frontend URL
   FRONTEND_URL=http://localhost:5173
   ```

5. **Initialize databases:**
   ```bash
   python main.py  # Creates tables and indexes
   ```

### Frontend Setup

1. **Navigate to client directory:**
   ```bash
   cd /Users/vijaypratapyadav/Food_Waste_Management/client
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create `.env` file:**
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```

4. **Start development server:**
   ```bash
   npm run dev
   ```

---

## 📁 Project Structure

```
Food_Waste_Management/
│
├── client/                          # React Frontend
│   ├── src/
│   │   ├── App.jsx                 # Main app component with routing
│   │   ├── main.jsx                # React entry point
│   │   ├── index.css               # Global styles
│   │   ├── App.css                 # App-specific styles
│   │   │
│   │   ├── pages/                  # Page components
│   │   │   ├── Home.jsx            # Landing page
│   │   │   ├── Login.jsx           # Login page
│   │   │   ├── Register.jsx        # Registration page
│   │   │   ├── StoreDetailView.jsx # Individual store details
│   │   │   ├── StoreListView.jsx   # Stores/restaurants listing
│   │   │   ├── cart/
│   │   │   │   └── CartPage.jsx    # Shopping cart page
│   │   │   ├── partner/            # Partner dashboard pages
│   │   │   │   ├── PartnerDashboardPage.jsx
│   │   │   │   ├── PartnersPage.jsx
│   │   │   │   ├── PartnerProfile.jsx
│   │   │   │   ├── StoresManagement.jsx
│   │   │   │   ├── RestaurantsManagement.jsx
│   │   │   │   ├── PartnerStoreItems.jsx
│   │   │   │   ├── StoreProfile.jsx
│   │   │   │   ├── InventoryUpload.jsx
│   │   │   │   ├── InventorySuggestions.jsx
│   │   │   │   └── DailySalesEntry.jsx
│   │   │   └── admin/              # Admin pages
│   │   │       ├── AdminDashboard.jsx
│   │   │       ├── AdminLayout.jsx
│   │   │       ├── VerificationRequestsList.jsx
│   │   │       └── VerificationRequestDetail.jsx
│   │   │
│   │   ├── components/             # Reusable components
│   │   │   ├── Auth/
│   │   │   │   └── Protected.jsx   # Route protection component
│   │   │   ├── cart/
│   │   │   │   ├── CartDropdown.jsx
│   │   │   │   ├── CartIcon.jsx
│   │   │   │   └── CartItems.jsx
│   │   │   ├── customer/
│   │   │   │   ├── Navbar.jsx
│   │   │   │   ├── ProductCard.jsx
│   │   │   │   ├── ProfileDropdown.jsx
│   │   │   │   ├── StoreCard.jsx
│   │   │   │   └── UpdateProfileModal.jsx
│   │   │   └── partners/
│   │   │       ├── PartnerDashboard.jsx
│   │   │       ├── PartnerProfileDropdown.jsx
│   │   │       └── PartnerRegistration.jsx
│   │   │
│   │   ├── context/                # React Context for state management
│   │   │   ├── AuthContext.jsx     # Authentication state
│   │   │   └── CartContext.jsx     # Shopping cart state
│   │   │
│   │   ├── services/
│   │   │   └── api.js              # Axios API client and endpoints
│   │   │
│   │   └── assets/                 # Images, icons, static files
│   │
│   ├── public/                     # Static public assets
│   ├── index.html                  # HTML entry point
│   ├── package.json                # Frontend dependencies
│   ├── vite.config.js              # Vite configuration
│   ├── eslint.config.js            # Linting rules
│   └── vercel.json                 # Vercel deployment config
│
├── server/                         # Flask Backend
│   ├── main.py                     # Entry point
│   ├── requirements.txt            # Python dependencies
│   │
│   └── app/
│       ├── app.py                  # Flask app factory
│       ├── config.py               # Configuration settings
│       ├── db.py                   # Database initialization
│       │
│       ├── api/                    # API Routes (Blueprints)
│       │   ├── auth_routes.py      # Authentication endpoints
│       │   ├── user_routes.py      # User management endpoints
│       │   ├── store_routes.py     # Store endpoints
│       │   ├── item_routes.py      # Product endpoints
│       │   ├── cart_routes.py      # Shopping cart endpoints
│       │   ├── partner_routes.py   # Partner endpoints
│       │   ├── inventory_routes.py # Inventory & ML endpoints
│       │   └── admin_routes.py     # Admin endpoints
│       │
│       ├── models/                 # MongoDB Models
│       │   ├── User.py             # User model
│       │   ├── Store.py            # Store model
│       │   ├── Item.py             # Product item model
│       │   ├── Cart.py             # Shopping cart model
│       │   ├── Partner.py          # Partner/seller model
│       │   └── VerificationRequest.py # Verification request model
│       │
│       ├── postgresdb/             # PostgreSQL Integration
│       │   ├── postgres.py         # PostgreSQL connection
│       │   └── schema.sql          # Database schema
│       │
│       ├── ml/                     # Machine Learning Models
│       │   ├── feature_engineering.py    # Feature extraction
│       │   ├── expiry_risk_model.py      # LightGBM expiry prediction
│       │   ├── demand_forecast.py        # Prophet demand forecasting
│       │   ├── discount_optimizer.py     # Discount optimization
│       │   └── models/              # Trained model files
│       │
│       ├── services/               # Business logic services
│       │   ├── inventory_upload.py  # Excel inventory parser
│       │   ├── ml_service.py        # ML orchestration
│       │   ├── cloudinary_service.py # File upload service
│       │   ├── sale_publisher.py    # Sales event publishing
│       │   └── store_sync.py        # Store synchronization
│       │
│       └── middleware/
│           └── admin_middleware.py  # Admin authorization
│
└── README.md                       # This file
```

---

## 🚀 Running the Application

### Start Backend Server

```bash
cd server
source venv/bin/activate
python main.py
```
Backend runs on: `http://localhost:5000`

### Start Frontend Development Server

```bash
cd client
npm run dev
```
Frontend runs on: `http://localhost:5173`

### Build for Production

**Frontend:**
```bash
npm run build
```

**Backend:**
```bash
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

---

## 📡 API Endpoints

### Authentication Routes (`/api/auth`)
| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| POST | `/register` | User registration | ❌ |
| POST | `/login` | User login | ❌ |
| POST | `/logout` | User logout | ✅ |
| POST | `/refresh` | Refresh JWT token | ✅ |

### User Routes (`/api/users`)
| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| GET | `/profile` | Get current user profile | ✅ |
| PUT | `/profile` | Update user profile | ✅ |
| GET | `/:userId` | Get user by ID | ✅ |

### Store Routes (`/api/stores`)
| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| GET | `/` | List all stores | ❌ |
| GET | `/:storeId` | Get store details | ❌ |
| POST | `/` | Create new store | ✅ |
| PUT | `/:storeId` | Update store | ✅ |
| DELETE | `/:storeId` | Delete store | ✅ |

### Item Routes (`/api/items`)
| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| GET | `/` | List all items | ❌ |
| GET | `/:itemId` | Get item details | ❌ |
| POST | `/` | Create new item | ✅ |
| PUT | `/:itemId` | Update item | ✅ |
| DELETE | `/:itemId` | Delete item | ✅ |

### Cart Routes (`/api/cart`)
| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| GET | `/` | Get user's cart | ✅ |
| POST | `/add` | Add item to cart | ✅ |
| PUT | `/:itemId` | Update item quantity | ✅ |
| DELETE | `/:itemId` | Remove item from cart | ✅ |
| DELETE | `/clear` | Clear entire cart | ✅ |

### Partner Routes (`/api/partners`)
| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| GET | `/` | List all partners | ❌ |
| GET | `/profile` | Get partner profile | ✅ |
| POST | `/register` | Register as partner | ✅ |
| PUT | `/profile` | Update partner profile | ✅ |
| GET | `/stores` | Get partner's stores | ✅ |

### Inventory Routes (`/api/inventory`)
| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| POST | `/upload` | Upload inventory from Excel | ✅ |
| GET | `/template` | Download Excel template | ❌ |
| GET | `/suggestions/:storeId` | Get ML discount suggestions | ✅ |
| POST | `/confirm-sale` | Confirm discount sale | ✅ |

### Admin Routes (`/api/admin`)
| Method | Endpoint | Purpose | Auth |
|--------|----------|---------|------|
| GET | `/dashboard` | Admin statistics | ✅ |
| GET | `/verification-requests` | List verification requests | ✅ |
| GET | `/verification-requests/:requestId` | Get request details | ✅ |
| POST | `/verification-requests/:requestId/approve` | Approve request | ✅ |
| POST | `/verification-requests/:requestId/reject` | Reject request | ✅ |
| PUT | `/verification-requests/:requestId/notes` | Add admin notes | ✅ |

---

## 💾 Database Schema

### PostgreSQL Tables

#### `users`
```sql
- id (UUID)
- email (VARCHAR, UNIQUE)
- password_hash (VARCHAR)
- name (VARCHAR)
- phone (VARCHAR)
- address (TEXT)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

#### `inventory_batches`
```sql
- id (UUID)
- store_id (TEXT)
- product_id (UUID)
- quantity (INTEGER)
- quantity_sold (INTEGER)
- quantity_wasted (INTEGER)
- received_date (DATE)
- expiry_date (DATE)
- current_discount (NUMERIC)
- status (VARCHAR: 'active', 'sold_out', 'expired', 'wasted')
- created_at (TIMESTAMP)
```

#### `products`
```sql
- id (UUID)
- store_id (TEXT)
- category (VARCHAR)
- base_price (NUMERIC)
- cost_price (NUMERIC)
- shelf_life_days (INTEGER)
- perishability (VARCHAR: 'high', 'medium', 'low')
```

#### `daily_sales`
```sql
- id (SERIAL)
- store_id (TEXT)
- product_id (UUID)
- sale_date (DATE)
- units_sold (INTEGER)
- avg_discount_pct (NUMERIC)
- day_of_week (INTEGER)
- month (INTEGER)
```

#### `stores`
```sql
- id (TEXT, PRIMARY KEY)
- store_type (VARCHAR: 'store', 'restaurant')
- tier (INTEGER)
- city (VARCHAR)
- region (VARCHAR)
```

### MongoDB Collections

#### `users`
```javascript
{
  _id: ObjectId,
  email: String,
  password: String (hashed),
  name: String,
  phone: String,
  role: String ('customer', 'partner', 'admin'),
  createdAt: Date,
  updatedAt: Date
}
```

#### `stores`
```javascript
{
  _id: ObjectId,
  partner_id: ObjectId,
  name: String,
  store_type: String ('store', 'restaurant'),
  description: String,
  address: String,
  city: String,
  contact: {
    email: String,
    phone: String
  },
  location: {
    type: 'Point',
    coordinates: [longitude, latitude]
  },
  open_hours: {
    monday: { open: String, close: String },
    tuesday: { ... },
    // ... other days
  },
  pickup_defaults: {
    location: String,
    time_slots: [String],
    instructions: String
  },
  verification_status: String ('pending', 'approved', 'rejected'),
  documents: [ObjectId],
  createdAt: Date,
  updatedAt: Date
}
```

#### `items` (Products)
```javascript
{
  _id: ObjectId,
  store_id: ObjectId,
  name: String,
  description: String,
  category: String,
  base_price: Number,
  current_price: Number (discounted),
  discount_percent: Number,
  expiry_date: Date,
  quantity: Number,
  image_url: String,
  status: String ('available', 'sold_out', 'expired'),
  createdAt: Date,
  updatedAt: Date
}
```

---

## 🤖 Machine Learning Models

### 1. **Expiry Risk Model** (`expiry_risk_model.py`)
- **Type**: Binary Classification (LightGBM)
- **Purpose**: Predict which inventory batches will expire before being sold
- **Output**: Risk scores [0, 1] categorized as:
  - **Low** (< 0.3): No action needed
  - **Medium** (0.3-0.6): Start monitoring
  - **High** (0.6-0.8): Apply discount soon
  - **Critical** (> 0.8): Apply heavy discount immediately
- **Features**: Days to expiry, avg daily units, surplus qty, shelf life, store type, etc.

### 2. **Demand Forecasting** (`demand_forecast.py`)
- **Type**: Time-Series Forecasting (Prophet)
- **Purpose**: Predict product demand for the next 30 days
- **Input**: Historical daily sales data
- **Output**: Predicted units to sell per day with confidence intervals
- **Use Case**: Helps partners prepare inventory and plan promotions

### 3. **Discount Optimizer** (`discount_optimizer.py`)
- **Type**: Optimization Algorithm
- **Purpose**: Recommend optimal discount percentages to maximize revenue
- **Inputs**: Cost price, base price, demand forecast, expiry risk
- **Output**: Recommended discount % and expected sales
- **Goal**: Balance between selling quickly and maintaining margin

### 4. **Feature Engineering** (`feature_engineering.py`)
- **Purpose**: Build feature matrix for ML models from raw database data
- **Handles**: Missing values, categorical encoding, normalization
- **Input**: Data from PostgreSQL tables
- **Output**: Clean, structured pandas DataFrame ready for model training

---

## 🎨 UI Components & HTML Tags Used

### **Main Layout Components**

#### **Navbar** (`components/customer/Navbar.jsx`)
```jsx
// Tags used:
<nav>              // Navigation container
<div>              // Layout wrapper
<Link>             // React Router links
<button>           // Interactive buttons
<img>              // Logo and images
<span>             // Text and badges
<ul>/<li>          // Menu lists (via dropdowns)
```

#### **Product Card** (`components/customer/ProductCard.jsx`)
```jsx
<article>          // Card container
<img>              // Product image
<h3>               // Product name
<p>                // Description and details
<div>              // Price section
<span>             // Price tags and badges
<button>           // Add to cart button
<del>              // Original price (strikethrough)
```

#### **Store Card** (`components/customer/StoreCard.jsx`)
```jsx
<section>          // Store container
<img>              // Store logo/image
<h2>               // Store name
<p>                // Store info and description
<div>              // Rating and stats
<button>           // View store button
<span>             // Badge for store type
```

### **Authentication Components**

#### **Login/Register Pages** (`pages/Login.jsx`, `pages/Register.jsx`)
```jsx
<form>             // Form container
<input>            // Text inputs (email, password, name)
<type="email">     // Email validation
<type="password">  // Password field
<type="checkbox">  // Terms agreement
<button type="submit"> // Submit button
<label>            // Form labels
<span>             // Error messages
<Link>             // Navigation links
```

### **Shopping Cart Components**

#### **Cart Page** (`pages/cart/CartPage.jsx`)
```jsx
<table>            // Cart items table
<thead>/<tbody>    // Table structure
<tr>/<td>          // Table rows and cells
<img>              // Product thumbnail
<input type="number"> // Quantity input
<button>           // Remove item button
<aside>            // Cart summary sidebar
<div>              // Price breakdown
<button>           // Checkout button
```

#### **Cart Dropdown** (`components/cart/CartDropdown.jsx`)
```jsx
<div>              // Dropdown container
<ul>               // Item list
<li>               // Individual items
<span>             // Price and quantity
<button>           // View cart / Checkout
<small>            // Item count badge
```

### **Partner Dashboard Components**

#### **Store Profile** (`pages/partner/StoreProfile.jsx`)
```jsx
<form>             // Profile edit form
<input>            // Text fields
<textarea>         // Long text descriptions
<select>           // Dropdown menus
<div>              // Field sections
<section>          // Major sections (hours, documents)
<table>            // Operating hours table
<button>           // Save changes button
<div>              // Opening hours picker
<input type="time"> // Time inputs
<label>            // Field labels
```

#### **Inventory Upload** (`pages/partner/InventoryUpload.jsx`)
```jsx
<form>             // Upload form
<input type="file"> // File input for Excel
<button>           // Download template button
<div>              // Upload status message
<span>             // Success/error indicators
<progress>        // Upload progress bar
<table>            // Preview of uploaded data
```

#### **Inventory Suggestions** (`pages/partner/InventorySuggestions.jsx`)
```jsx
<div>              // Suggestions container
<section>          // Risk category sections
<article>          // Individual suggestion card
<h3>               // Product name
<p>                // Risk details
<span>             // Risk level badge (low/medium/high/critical)
<div>              // Discount recommendation
<button>           // Apply discount button
<div>              // Statistics and metrics
```

### **Admin Dashboard Components**

#### **Verification Requests** (`pages/admin/VerificationRequestsList.jsx`)
```jsx
<table>            // Requests table
<thead>/<tbody>    // Table structure
<tr>/<td>          // Rows and cells
<tr>               // Clickable rows
<span>             // Status badges
<button>           // View details button
<div>              // Pagination controls
<select>           // Filter dropdown
```

#### **Verification Details** (`pages/admin/VerificationRequestDetail.jsx`)
```jsx
<div>              // Main container
<section>          // Info sections
<h2>               // Section titles
<p>                // Information display
<div>              // Field groups
<img>              // Document previews
<a>                // Document download links
<textarea>         // Admin notes
<button>           // Approve/Reject buttons
<div>              // Status indicators
<span>             // Badge for status
```

### **Common UI Patterns**

#### **Modal/Dialog** (`components/customer/UpdateProfileModal.jsx`)
```jsx
<div>              // Modal backdrop
<div>              // Modal dialog
<h2>               // Modal title
<form>             // Modal content
<button>           // Close button
<button>           // Action buttons (Save, Cancel)
```

#### **Dropdown Menu** (`components/customer/ProfileDropdown.jsx`)
```jsx
<div>              // Dropdown container
<button>           // Trigger button
<ul>               // Menu list
<li>/<a>           // Menu items
<Link>             // Navigation links
```

#### **Loading States**
```jsx
<div>              // Spinner container
<Loader2>          // From lucide-react (rotating icon)
<p>                // Loading text message
```

#### **Error Messages**
```jsx
<div>              // Error container (red background)
<span>             // Error icon from lucide-react
<p>                // Error message text
<button>           // Retry button
```

### **Tailwind CSS Classes Used**

Common utility classes throughout the project:

```css
/* Layout */
flex, grid, gap, p-*, m-*, w-*, h-*

/* Colors & Backgrounds */
bg-green-600, bg-white, bg-red-50, bg-emerald-100
text-gray-800, text-white, text-green-600

/* Typography */
text-xs, text-sm, text-base, text-lg, text-xl, text-2xl, text-3xl, text-4xl
font-bold, font-semibold, font-medium

/* Borders & Shadows */
border, border-green-200, rounded-lg, shadow, shadow-lg
ring-2, ring-offset-2

/* States & Interactions */
hover:bg-gray-100, focus:ring-2, transition, duration-200
disabled:opacity-50, disabled:cursor-not-allowed

/* Responsive */
md:flex, lg:grid, sm:text-sm, md:text-base, lg:text-lg
```

### **Icon Library** (Lucide React)

```jsx
// Navigation & UI
<Home>, <Menu>, <X>, <ChevronDown>, <ChevronUp>, <ChevronLeft>, <ChevronRight>

// Commerce
<Store>, <UtensilsCrossed>, <ShoppingCart>, <ShoppingBag>, <Package>

// User & Profile
<User>, <LogIn>, <LogOut>, <Settings>, <Bell>, <Mail>, <Phone>

// Status & Indicators
<AlertCircle>, <CheckCircle>, <Loader2>, <Spinner>

// Content Management
<FileText>, <Image>, <Plus>, <Trash2>, <Edit>, <Save>, <Download>

// Location & Business
<MapPin>, <Clock>, <Building2>, <ExternalLink>

// Visualization
<TrendingUp>, <TrendingDown>, <BarChart3>, <PieChart>, <Calendar>
```

---

## 🔐 Authentication Flow

```
1. User Registration/Login
   ├── Submit credentials
   ├── Backend validates & hashes password
   ├── JWT token generated
   └── Token stored in localStorage

2. Protected Routes
   ├── Check token existence
   ├── Verify token validity
   └── Allow/Deny access

3. API Requests
   ├── Add Authorization header with token
   ├── Backend verifies token
   └── Execute request if authorized

4. Token Refresh
   ├── Check token expiry
   ├── Request new token if expired
   └── Update stored token
```

---

## 🚀 Deployment

### Frontend (Vercel)
1. Push code to GitHub
2. Connect repository to Vercel
3. Configure environment variables
4. Auto-deploy on push

### Backend (Heroku/Railway)
1. Create app on hosting platform
2. Set environment variables
3. Deploy using Git or Docker
4. Configure PostgreSQL and MongoDB connections

---

## 📊 Project Statistics

| Metric | Value |
|--------|-------|
| Total Files | ~80+ |
| Frontend Components | ~15+ |
| API Routes | 8 Blueprints |
| ML Models | 4 Models |
| Database Tables | 8 (PostgreSQL) |
| MongoDB Collections | 5 |
| React Pages | 15+ |
| Code Lines | 10,000+ |

---

## 🤝 Contributing

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/AmazingFeature`)
3. **Commit** changes (`git commit -m 'Add AmazingFeature'`)
4. **Push** to branch (`git push origin feature/AmazingFeature`)
5. **Open** a Pull Request

### Code Style Guidelines
- **Frontend**: ESLint configuration in `eslint.config.js`
- **Backend**: Follow PEP 8 Python standards
- **Formatting**: Use consistent indentation (2 spaces for JS, 4 for Python)

---

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

## 👥 Authors

- **Vijay Pratap Yadav** - Full Stack Developer

---

## 📞 Support & Contact

For support, email: support@smartexpiry.com

Or visit our website: [smartexpiry.com](https://www.smartexpiry.com)

---

## 🙏 Acknowledgments

- **React** team for the amazing UI framework
- **Flask** community for the lightweight web framework
- **LightGBM** and **Prophet** for ML capabilities
- **TailwindCSS** for utility-first styling
- All contributors and testers

---

**Last Updated**: 2026-07-07  
**Version**: 1.0.0  
**Status**: Active Development

---

Made with ❤️ to reduce food waste and create a sustainable future.
