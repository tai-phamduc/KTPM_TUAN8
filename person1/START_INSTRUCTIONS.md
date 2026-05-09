# Person 1 Startup Instructions

Use this file to start all services for Person 1.

## 1) Open 4 terminals

## 2) Start Auth PU (Terminal 1)

```powershell
cd c:\Users\Admin\Desktop\week7\person1\auth-service
npm start
```

Expected log:
- `Auth PU running on port 8085`
- `Connected to Redis at 172.20.10.7:6379`

## 3) Start Cart PU (Terminal 2)

```powershell
cd c:\Users\Admin\Desktop\week7\person1\cart-service
npm start
```

Expected log:
- `Cart PU running on port 8082`
- `Connected to Redis at 172.20.10.7:6379`

## 4) Start Order PU (Terminal 3)

```powershell
cd c:\Users\Admin\Desktop\week7\person1\order-service
npm start
```

Expected log:
- `Order PU running on port 8083`
- `Connected to Redis at 172.20.10.7:6379`

## 5) Start Frontend (Terminal 4)

```powershell
cd c:\Users\Admin\Desktop\week7\person1\frontend
npm run dev
```

Open:
- `http://localhost:3000`

## 6) Quick network checks (optional)

```powershell
Test-NetConnection 172.20.10.7 -Port 6379
Test-NetConnection 172.20.10.7 -Port 8081
Test-NetConnection 172.20.10.7 -Port 8084
```

All should show:
- `TcpTestSucceeded : True`

## 7) Demo flow

1. Register account
2. Login
3. Browse products
4. Add to cart
5. Checkout
6. Logout
