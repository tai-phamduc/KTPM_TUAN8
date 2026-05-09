# Person 1 — Implementation Plan
## Role: Frontend (ReactJS) + Auth PU (PU0) + Cart PU (PU2) + Order PU (PU3)

> **Architecture**: Space-Based Architecture — Flash Sale System
> **Machine**: Máy A
> **Services**: Frontend (:3000), Auth PU (:8085), Cart PU (:8082), Order PU (:8083)
> **Partner (Máy B)**: Redis (:6379), Product PU (:8081), Inventory PU (:8084)

---

## Important Context

- This is a **Space-Based Architecture** assignment. The core principle is: **NO DATABASE**. All data lives in Redis (Data Grid) running on the partner's machine (Máy B).
- Person 1's services connect to Redis on the partner's IP (e.g., `192.168.1.20:6379`).
- All backend PUs must enable **CORS** so the Frontend can call them.
- The partner (Person 2) will build: Redis setup, Product PU (GET /products, GET /products/{id}), and Inventory PU (GET /stock/{productId}).

---

## Shared API Contract (Both people must follow this)

### Product PU (PU1) — Built by Person 2 on port 8081
```
GET /products
Response: [{ "id": "p1", "name": "iPhone 15", "price": 999, "image": "..." }, ...]

GET /products/:id
Response: { "id": "p1", "name": "iPhone 15", "price": 999, "description": "...", "image": "..." }
```

### Cart PU (PU2) — Built by Person 1 on port 8082
```
POST /cart/add
Body: { "userId": "user1", "productId": "p1", "name": "iPhone 15", "price": 999, "quantity": 1 }
Response: { "success": true, "cart": [...] }

GET /cart?userId=user1
Response: { "userId": "user1", "items": [{ "productId": "p1", "name": "iPhone 15", "price": 999, "quantity": 2 }] }

DELETE /cart?userId=user1
Response: { "success": true }
```

### Order PU (PU3) — Built by Person 1 on port 8083
```
POST /checkout
Body: { "userId": "user1" }
Response: { "success": true, "orderId": "ord_xxx", "items": [...], "total": 1998 }
  OR
Response: { "success": false, "message": "Not enough stock for iPhone 15" }
```

### Inventory PU (PU4) — Built by Person 2 on port 8084
```
GET /stock/:productId
Response: { "productId": "p1", "stock": 50 }

POST /stock/decrease
Body: { "productId": "p1", "quantity": 2 }
Response: { "success": true, "remaining": 48 }
  OR
Response: { "success": false, "message": "Not enough stock" }
```

### Auth PU (PU0) — Built by Person 1 on port 8085
```
POST /auth/register
Body: { "username": "john", "password": "123456", "fullName": "John Doe" }
Response: { "success": true, "userId": "user_xxx", "token": "jwt_token_here" }
  OR
Response: { "success": false, "message": "Username already exists" }

POST /auth/login
Body: { "username": "john", "password": "123456" }
Response: { "success": true, "userId": "user_xxx", "fullName": "John Doe", "token": "jwt_token_here" }
  OR
Response: { "success": false, "message": "Invalid username or password" }

GET /auth/me
Headers: { "Authorization": "Bearer jwt_token_here" }
Response: { "userId": "user_xxx", "username": "john", "fullName": "John Doe" }
  OR
Response: 401 { "message": "Unauthorized" }
```

---

## Phase 0: Auth Processing Unit (PU0) — Register & Login

### Step 0.1 — Initialize Auth PU (Node.js + Express)

Create a Node.js project for the Auth service.

**Folder structure:**
```
person1/
├── auth-service/          ← PU0 (NEW)
│   ├── package.json
│   ├── server.js
│   └── .env
├── cart-service/          ← PU2
├── order-service/         ← PU3
└── frontend/              ← Frontend
```

**auth-service/package.json dependencies:**
- `express` — HTTP server
- `cors` — Enable cross-origin requests
- `ioredis` — Redis client
- `dotenv` — Environment variables
- `bcryptjs` — Password hashing (pure JS, no native build needed)
- `jsonwebtoken` — JWT token generation and verification

**auth-service/.env:**
```
PORT=8085
REDIS_HOST=192.168.1.20
REDIS_PORT=6379
JWT_SECRET=flash-sale-secret-key-2024
```
> Replace `192.168.1.20` with the partner's actual IP address.

### Step 0.2 — Implement Auth PU Server (server.js)

**Requirements:**
1. Connect to Redis using `ioredis` with host/port from `.env`
2. Enable CORS for all origins
3. Use `express.json()` middleware
4. Implement these endpoints:

**POST /auth/register**
- Read `username`, `password`, `fullName` from request body
- Validate: all 3 fields are required, return 400 if missing
- Check if username already exists: `hgetall user:{username}`
  - If exists, return `{ success: false, message: "Username already exists" }`
- Hash the password: `bcrypt.hashSync(password, 10)`
- Generate userId: `"user_" + Date.now()`
- Store user in Redis as a Hash:
  ```
  hset user:{username} userId {userId} username {username} password {hashedPassword} fullName {fullName}
  ```
- Also create a reverse lookup: `set userid:{userId} {username}`
- Generate JWT token: `jwt.sign({ userId, username }, JWT_SECRET, { expiresIn: '24h' })`
- Return `{ success: true, userId, fullName, token }`

**POST /auth/login**
- Read `username`, `password` from request body
- Get user from Redis: `hgetall user:{username}`
  - If not found, return `{ success: false, message: "Invalid username or password" }`
- Compare password: `bcrypt.compareSync(password, user.password)`
  - If mismatch, return `{ success: false, message: "Invalid username or password" }`
- Generate JWT token: `jwt.sign({ userId: user.userId, username }, JWT_SECRET, { expiresIn: '24h' })`
- Return `{ success: true, userId: user.userId, fullName: user.fullName, token }`

**GET /auth/me** (verify token & get user info)
- Read `Authorization` header → extract token after "Bearer "
- If no token, return 401 `{ message: "Unauthorized" }`
- Verify token: `jwt.verify(token, JWT_SECRET)`
  - If invalid/expired, return 401 `{ message: "Unauthorized" }`
- Get user data from Redis: `hgetall user:{decoded.username}`
- Return `{ userId: user.userId, username: user.username, fullName: user.fullName }` (no password!)

5. Listen on port from `.env` (8085)
6. Bind to `0.0.0.0`: `app.listen(PORT, '0.0.0.0', ...)`
7. Log `Auth PU running on port 8085` on startup

### Step 0.3 — Redis Key Design for Auth

```
user:{username}       → Hash { userId, username, password (hashed), fullName }
userid:{userId}       → String (username) — reverse lookup
```

Example:
```
HSET user:john userId user_1715270000 username john password $2a$10$xxx fullName "John Doe"
SET userid:user_1715270000 john
```

### Step 0.4 — Test Auth PU

```bash
# Start server
cd auth-service && node server.js

# Register
curl -X POST http://localhost:8085/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "john", "password": "123456", "fullName": "John Doe"}'
# Expected: { "success": true, "userId": "user_xxx", "fullName": "John Doe", "token": "..." }

# Login
curl -X POST http://localhost:8085/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "john", "password": "123456"}'
# Expected: { "success": true, "userId": "user_xxx", "fullName": "John Doe", "token": "..." }

# Verify token
curl http://localhost:8085/auth/me \
  -H "Authorization: Bearer <paste_token_here>"
# Expected: { "userId": "user_xxx", "username": "john", "fullName": "John Doe" }

# Duplicate register
curl -X POST http://localhost:8085/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "john", "password": "other", "fullName": "Other"}'
# Expected: { "success": false, "message": "Username already exists" }
```

---

## Phase 1: Project Setup & Cart Processing Unit (PU2)

### Step 1.1 — Initialize Cart PU (Node.js + Express)

Create a Node.js project for the Cart service.

**Folder structure:**
```
person1/
├── auth-service/          ← PU0 (already built in Phase 0)
├── cart-service/          ← PU2
│   ├── package.json
│   ├── server.js
│   └── .env
├── order-service/         ← PU3 (Phase 2)
└── frontend/              ← Frontend (Phase 3)
```

**cart-service/package.json dependencies:**
- `express` — HTTP server
- `cors` — Enable cross-origin requests
- `ioredis` — Redis client
- `dotenv` — Environment variables
- `uuid` — Generate order IDs (optional, can also use Date.now)

**cart-service/.env:**
```
PORT=8082
REDIS_HOST=192.168.1.20
REDIS_PORT=6379
```
> Replace `192.168.1.20` with the partner's actual IP address.

### Step 1.2 — Implement Cart PU Server (server.js)

**Requirements:**
1. Connect to Redis using `ioredis` with host/port from `.env`
2. Enable CORS for all origins
3. Implement these endpoints:

**POST /cart/add**
- Read `userId`, `productId`, `name`, `price`, `quantity` from request body
- Redis key pattern: `cart:{userId}` (use a Redis Hash)
- Store each cart item as a hash field: field = `productId`, value = JSON string of `{ productId, name, price, quantity }`
- If the product already exists in cart, increment the quantity
- Return the updated cart

**GET /cart?userId=xxx**
- Read `userId` from query params
- Get all fields from Redis hash `cart:{userId}` using `hgetall`
- Parse each value from JSON
- Return `{ userId, items: [...] }`

**DELETE /cart?userId=xxx**
- Delete Redis key `cart:{userId}` using `del`
- Return `{ success: true }`

4. Listen on port from `.env` (8082)
5. Log `Cart PU running on port 8082` on startup
6. Log `Connected to Redis at {host}:{port}` after successful Redis connection

### Step 1.3 — Test Cart PU

- Start the server: `node server.js`
- Test with curl or Postman:
  ```
  POST http://localhost:8082/cart/add
  Body: { "userId": "user1", "productId": "p1", "name": "Test Product", "price": 100, "quantity": 1 }
  
  GET http://localhost:8082/cart?userId=user1
  ```
- Verify data appears in Redis (partner can check with `redis-cli HGETALL cart:user1`)

---

## Phase 2: Order Processing Unit (PU3)

### Step 2.1 — Initialize Order PU

**Folder structure:**
```
person1/order-service/
├── package.json
├── server.js
└── .env
```

**order-service/.env:**
```
PORT=8083
REDIS_HOST=192.168.1.20
REDIS_PORT=6379
INVENTORY_URL=http://192.168.1.20:8084
```

**Dependencies:** Same as Cart PU (`express`, `cors`, `ioredis`, `dotenv`, `uuid`)

### Step 2.2 — Implement Order PU Server (server.js)

**Requirements:**
1. Connect to Redis using `ioredis` with host/port from `.env`
2. Enable CORS for all origins
3. Implement this endpoint:

**POST /checkout**
- Read `userId` from request body
- Step A: Get cart from Redis — `hgetall cart:{userId}`
- If cart is empty, return `{ success: false, message: "Cart is empty" }`
- Step B: For each item in cart, call Person 2's Inventory PU to decrease stock:
  ```
  POST http://{INVENTORY_URL}/stock/decrease
  Body: { "productId": "p1", "quantity": 2 }
  ```
  Use `fetch` (Node 18+) or `axios` to make this HTTP call.
- If any stock decrease fails (not enough stock), return error with the product name
- Step C: If all stock decreases succeed:
  - Create order object: `{ orderId: "ord_" + Date.now(), userId, items: [...], total: sum of (price * quantity), createdAt: new Date().toISOString() }`
  - Save order to Redis: key `order:{orderId}`, value = JSON string of order
  - Also push orderId to a list `orders:{userId}` using `rpush`
  - Delete the cart: `del cart:{userId}`
  - Return `{ success: true, orderId, items, total }`

4. **GET /orders?userId=xxx** (bonus endpoint)
- Get list of order IDs from `orders:{userId}` using `lrange`
- For each orderId, get order data from `order:{orderId}`
- Return array of orders

5. Listen on port from `.env` (8083)

### Step 2.3 — Test Order PU

- Requires Redis to be running (on partner's machine)
- Requires Inventory PU to be running (on partner's machine)
- Add items to cart via Cart PU first, then:
  ```
  POST http://localhost:8083/checkout
  Body: { "userId": "user1" }
  ```
- Verify stock decreased by checking with partner

---

## Phase 3: Frontend (ReactJS)

### Step 3.1 — Initialize React App

- Use Vite + React: `npx -y create-vite@latest ./ -- --template react`
- Install extra dependency: `axios` (for API calls)
- The frontend runs on port 3000 (configure in vite.config.js: `server: { port: 3000, host: '0.0.0.0' }`)

### Step 3.2 — Create API Config

Create `src/api/config.js`:
```js
// Replace these IPs with actual IPs before demo
const API = {
  AUTH:      'http://localhost:8085',        // Same machine (Person 1)
  PRODUCT:   'http://192.168.1.20:8081',   // Person 2's machine
  CART:      'http://localhost:8082',        // Same machine (Person 1)
  ORDER:     'http://localhost:8083',        // Same machine (Person 1)
  INVENTORY: 'http://192.168.1.20:8084',   // Person 2's machine
};
export default API;
```

### Step 3.3 — Implement Auth Pages (Login & Register)

**Auth context / state management:**

Create `src/context/AuthContext.jsx`:
- Use React Context + useState to manage auth state globally
- Store `{ userId, username, fullName, token }` in state
- On app mount, check `localStorage` for saved token
  - If token exists, call `GET {API.AUTH}/auth/me` with Bearer token
  - If valid, set user state; if 401, clear token from localStorage
- Provide `login(username, password)`, `register(username, password, fullName)`, and `logout()` functions
- `login()` calls `POST {API.AUTH}/auth/login`, saves token to localStorage, updates state
- `register()` calls `POST {API.AUTH}/auth/register`, saves token to localStorage, updates state
- `logout()` clears token from localStorage, resets state
- Export `useAuth()` hook for components to access auth state

**1. Login Page** (`src/components/Login.jsx`)
- Form with: username input, password input, "Login" button
- On submit, call `login(username, password)` from AuthContext
- Show error message if login fails
- Link to Register page: "Don't have an account? Register"
- On successful login, redirect to Product List page

**2. Register Page** (`src/components/Register.jsx`)
- Form with: fullName input, username input, password input, confirm password input, "Register" button
- Validate: confirm password matches password
- On submit, call `register(username, password, fullName)` from AuthContext
- Show error message if registration fails (e.g., username taken)
- Link to Login page: "Already have an account? Login"
- On successful register, redirect to Product List page

**3. Protected Routes**
- If user is NOT logged in, show Login page
- If user IS logged in, show the main app (Products, Cart, etc.)
- Simple approach: in `App.jsx`, check `useAuth().user`:
  ```jsx
  const { user } = useAuth();
  if (!user) return <Login /> or <Register /> (toggle between them)
  return <MainApp /> // Products, Cart, etc.
  ```

### Step 3.4 — Implement Product & Cart Pages

**Required pages (shown only when logged in):**

1. **Product List Page** (default page)
   - On mount, call `GET {API.PRODUCT}/products`
   - Display products in a grid (cards with image, name, price)
   - Each card shows current stock (call `GET {API.INVENTORY}/stock/{id}`)
   - Each card has "Add to Cart" button
   - "Add to Cart" calls `POST {API.CART}/cart/add` with `userId` from AuthContext
   - Show success toast/notification when added

2. **Cart Page**
   - On mount, call `GET {API.CART}/cart?userId={user.userId}` (userId from AuthContext)
   - Display cart items in a list/table (product name, price, quantity, subtotal)
   - Show total price at bottom
   - "Checkout" button → calls `POST {API.ORDER}/checkout` with `{ userId: user.userId }`
   - Show success/error message
   - On success, clear cart display and show order confirmation

3. **Navigation**
   - Nav bar with: "⚡ FLASH SALE" logo | "Products" | "Cart (N items)" | "Hello, {fullName}" | "Logout" button
   - Cart badge shows item count
   - "Logout" calls `logout()` from AuthContext

**Design requirements:**
- Modern, clean UI with good colors (dark theme preferred for flash sale vibes)
- Login/Register pages: centered card form with gradient background
- Use a bold header like "⚡ FLASH SALE" with a countdown timer (decorative)
- Product cards should look like an e-commerce site
- Responsive layout
- Loading spinners when fetching data
- Toast notifications for add-to-cart and login/register success

### Step 3.5 — userId from Auth (replaces hardcoded userId)

- **Do NOT hardcode userId anymore**
- Get userId from AuthContext: `const { user } = useAuth();`
- Use `user.userId` in all API calls (cart add, cart get, checkout)
- Each registered user gets their own cart in Redis (`cart:{userId}`)

### Step 3.6 — Test Full Flow

1. Open `http://localhost:3000`
2. See Login page (not logged in)
3. Click "Register" → create account (e.g., john / 123456 / John Doe)
4. Auto-redirected to Product List page
5. See product list (data from Person 2's PU1)
6. Click "Add to Cart" on a product
7. Go to Cart page, see the item
8. Click "Checkout"
9. Verify stock decreased (reload product list or check stock)
10. Cart should be empty after checkout
11. Click "Logout" → back to Login page
12. Login again with same credentials → cart should be empty (was cleared after checkout)

---

## Phase 4: Polish & Demo Prep

### Step 4.1 — Error Handling
- Handle network errors gracefully (partner's machine might be unreachable)
- Show user-friendly error messages
- Add loading states to all API calls

### Step 4.2 — Demo Checklist
- [ ] Auth PU running on port 8085
- [ ] Cart PU running on port 8082
- [ ] Order PU running on port 8083
- [ ] Frontend running on port 3000
- [ ] Can ping partner's machine
- [ ] All API calls use correct partner IP
- [ ] CORS enabled on all backend services
- [ ] Register → Login → browse → add to cart → checkout → stock decreases → logout

### Step 4.3 — Start Commands
```bash
# Terminal 1 — Auth PU
cd auth-service && node server.js

# Terminal 2 — Cart PU
cd cart-service && node server.js

# Terminal 3 — Order PU
cd order-service && node server.js

# Terminal 4 — Frontend
cd frontend && npm run dev
```

---

## File Tree Summary
```
person1/
├── PLAN.md                    ← This file
├── auth-service/
│   ├── package.json
│   ├── server.js              ← Auth PU (POST /auth/register, POST /auth/login, GET /auth/me)
│   └── .env                   ← REDIS_HOST, REDIS_PORT, PORT, JWT_SECRET
├── cart-service/
│   ├── package.json
│   ├── server.js              ← Cart PU (POST /cart/add, GET /cart, DELETE /cart)
│   └── .env                   ← REDIS_HOST, REDIS_PORT, PORT
├── order-service/
│   ├── package.json
│   ├── server.js              ← Order PU (POST /checkout, GET /orders)
│   └── .env                   ← REDIS_HOST, REDIS_PORT, PORT, INVENTORY_URL
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/config.js      ← API URLs for all PUs (including AUTH)
        ├── App.jsx            ← Main app with auth check + routing
        ├── App.css            ← Styles
        ├── context/
        │   └── AuthContext.jsx ← Auth state management (login, register, logout)
        ├── components/
        │   ├── Login.jsx       ← Login form
        │   ├── Register.jsx    ← Register form
        │   ├── Navbar.jsx      ← Nav with user info + logout
        │   ├── ProductList.jsx
        │   ├── ProductCard.jsx
        │   └── Cart.jsx
        └── main.jsx
```
