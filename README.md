# MERN Stack Developer Assessment - Chat Application

Complete implementation of all assessment requirements.

## 📋 Assessment Sections Completed

### Section 1: Backend & Database (25 mins)

#### 1.1 Complex MongoDB Query ✅
- Aggregation query to get total messages in last 24 hours
- Top 3 users by message count
- **Location**: `server.js` - `/api/analytics` endpoint

#### 1.2 Express Error Handling ✅
- Error handler middleware that catches all unhandled errors
- Logs error message and stack trace
- Returns proper error response
- **Location**: `server.js` - `errorHandler` middleware and `/test` route

#### 1.3 Async Bug Debugging ✅
- Fixed 5 issues in `/save` endpoint:
  1. Missing `await` on async operation
  2. No error handling
  3. No timestamp field
  4. No input validation
  5. Response sent before operation completes
- **Location**: `server.js` - `/save` endpoint

### Section 2: Frontend React (20 mins)

#### 2.1 Real-Time Chat Rendering ✅
- Fetches messages from `/api/messages`
- Displays messages sorted by timestamp
- Auto-scrolls to latest message
- **Location**: `client/src/components/ChatWindow.js`

#### 2.2 Optimizing Rendering ✅
- Pagination approach: Only render latest 50 messages
- Load more on scroll-up using Intersection Observer
- **Location**: `client/src/components/ChatWindowOptimized.js`
- **Documentation**: `OPTIMIZATION_EXPLANATION.md`

## 🚀 Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (running locally or connection string)

### Installation

1. **Install backend dependencies:**
```bash
npm install
```

2. **Install frontend dependencies:**
```bash
cd client
npm install
cd ..
```

3. **Configure environment:**
```bash
# Copy .env.example to .env
cp .env.example .env

# Edit .env with your MongoDB connection string and JWT secret
# MONGODB_URI=mongodb://localhost:27017
# JWT_SECRET=your-secret-key-change-in-production
# CLIENT_URL=http://localhost:3000
```

4. **Start MongoDB:**
   - Make sure MongoDB is running on your system
   - Or update `MONGODB_URI` in `.env` to your MongoDB Atlas connection string

### Running the Application

**Option 1: Run separately**
```bash
# Terminal 1 - Backend
npm start

# Terminal 2 - Frontend
cd client && npm start
```

**Option 2: Run with concurrently (if installed)**
```bash
npm run dev:all
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## 📡 API Endpoints

### `GET /api/analytics`
Returns analytics for last 24 hours:
- Total messages received
- Top 3 users by message count

**Response:**
```json
{
  "success": true,
  "data": {
    "totalMessages": 150,
    "topUsers": [
      { "user": "919876543210", "messageCount": 45 },
      { "user": "919876543211", "messageCount": 38 },
      { "user": "919876543212", "messageCount": 27 }
    ]
  }
}
```

### `POST /save`
Saves a new message to the database.

**Request Body:**
```json
{
  "from": "919876543210",
  "message": "Hello",
  "to": "bot"
}
```

**Response:**
```json
{
  "status": "saved",
  "id": "...",
  "message": "Message saved successfully"
}
```

### `GET /api/messages` (Protected)
Fetches all messages sorted by timestamp. Requires authentication.

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "messages": [...]
}
```

### `POST /api/messages/send` (Protected)
Sends a new message. Requires authentication.

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "message": "Hello, this is my message",
  "to": "bot"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Message sent successfully",
  "data": { ... }
}
```

### `POST /api/auth/signup`
Creates a new user account.

**Request Body:**
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User created successfully",
  "token": "jwt_token_here",
  "user": {
    "id": "...",
    "username": "johndoe",
    "email": "john@example.com"
  }
}
```

### `POST /api/auth/login`
Logs in an existing user.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "token": "jwt_token_here",
  "user": {
    "id": "...",
    "username": "johndoe",
    "email": "john@example.com"
  }
}
```

### `GET /api/auth/me` (Protected)
Gets the current authenticated user. Requires authentication.

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "...",
    "username": "johndoe",
    "email": "john@example.com"
  }
}
```

### `GET /test`
Test endpoint that throws an error to demonstrate error handling.

### `GET /health`
Health check endpoint.

## 🧪 Testing the Implementation

1. **Test MongoDB Query:**
   - Insert some test messages with timestamps
   - Visit: http://localhost:5000/api/analytics

2. **Test Error Handling:**
   - Visit: http://localhost:5000/test
   - Check console for error logs
   - Verify error response

3. **Test /save Endpoint:**
   ```bash
   curl -X POST http://localhost:5000/save \
     -H "Content-Type: application/json" \
     -d '{"from":"919876543210","message":"Test message"}'
   ```

4. **Test Authentication:**
   - Open http://localhost:3000
   - You'll be redirected to login page
   - Create an account or login
   - You'll be redirected to the chat page

5. **Test Real-Time Messaging:**
   - Open multiple browser windows/tabs
   - Login with different accounts
   - Send messages from one window
   - Messages should appear instantly in all windows

## 📁 Project Structure

```
.
├── server.js                          # Express server with all endpoints
├── package.json                       # Backend dependencies
├── .env.example                      # Environment variables template
├── README.md                         # This file
├── OPTIMIZATION_EXPLANATION.md       # Section 2.2 explanation
└── client/
    ├── package.json                  # Frontend dependencies
    ├── public/
    │   └── index.html
    └── src/
        ├── index.js
        ├── App.js
        ├── context/
        │   └── AuthContext.js        # Authentication context
        └── components/
            ├── ChatWindow.js         # Real-time chat with Socket.io
            ├── ChatWindowOptimized.js # Section 2.2 implementation
            ├── Login.js              # Login page
            ├── Signup.js             # Signup page
            └── Auth.css             # Authentication styles
```

## 🆕 New Features Added

### Real-Time Messaging with WebSocket
- ✅ Socket.io integration for live message updates
- ✅ Messages appear instantly without page refresh
- ✅ Real-time synchronization across all connected clients

### User Authentication
- ✅ User signup with email and password
- ✅ User login with JWT tokens
- ✅ Protected routes requiring authentication
- ✅ Secure password hashing with bcrypt
- ✅ Session management with localStorage

### Message Sending
- ✅ Send messages directly from the chat interface
- ✅ Real-time message broadcasting
- ✅ Message input with validation
- ✅ User identification in messages

## 🔍 Key Features

- ✅ Production-ready error handling
- ✅ Proper async/await usage
- ✅ Input validation
- ✅ Timestamp management
- ✅ Auto-scrolling chat UI
- ✅ Optimized rendering for large datasets
- ✅ Clean, commented code
- ✅ RESTful API design
- ✅ JWT authentication
- ✅ Real-time WebSocket communication

## 📝 Notes

- All code includes comments explaining functionality
- Error handling is comprehensive
- Code follows best practices for production use
- MongoDB connection includes graceful shutdown handling
- Frontend includes loading and error states

