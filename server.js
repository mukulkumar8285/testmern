const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { MongoClient, ObjectId } = require('mongodb');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME = 'chatdb';
const COLLECTION_NAME = 'messages';
const USERS_COLLECTION = 'users';
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Middleware
app.use(cors());
app.use(express.json());

// JWT Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// MongoDB connection
let db;
let client;

async function connectDB() {
  try {
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    db = client.db(DB_NAME);
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
}

// ============================================
// SECTION 1.1: Complex MongoDB Query
// ============================================
/**
 * Aggregation query to get:
 * 1. Total number of messages received in the last 24 hours
 * 2. Top 3 users (by from) who sent the most messages in that period
 */
app.get('/api/analytics', async (req, res, next) => {
  try {
    const collection = db.collection(COLLECTION_NAME);
    
    // Calculate timestamp for 24 hours ago
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const result = await collection.aggregate([
      // Stage 1: Filter messages from last 24 hours
      {
        $match: {
          timestamp: { $gte: twentyFourHoursAgo },
          to: "bot" 
        }
      },
      {
        $group: {
          _id: "$from",
          messageCount: { $sum: 1 }
        }
      },
      {
        $sort: { messageCount: -1 }
      },
      {
        $facet: {
          totalMessages: [
            { $group: { _id: null, total: { $sum: "$messageCount" } } }
          ],
          topUsers: [
            { $limit: 3 },
            {
              $project: {
                _id: 0,
                user: "$_id",
                messageCount: 1
              }
            }
          ]
        }
      },
      {
        $project: {
          totalMessages: { $ifNull: [{ $arrayElemAt: ["$totalMessages.total", 0] }, 0] },
          topUsers: 1
        }
      }
    ]).toArray();

    res.json({
      success: true,
      data: result[0] || { totalMessages: 0, topUsers: [] }
    });
  } catch (error) {
    next(error);
  }
});

// ============================================
// SECTION 1.2: Express Error Handling
// ============================================
/**
 * Error handling middleware
 * Catches all unhandled errors, logs them, and responds with proper error message
 */
const errorHandler = (err, req, res, next) => {
  // Log error message and stack trace
  console.error('❌ Error occurred:');
  console.error('Message:', err.message);
  console.error('Stack:', err.stack);
  
  // Respond with error
  res.status(500).json({
    error: "Something went wrong"
  });
};

// Sample route that throws an error intentionally
app.get('/test', (req, res, next) => {
  try {
    throw new Error('This is a test error to demonstrate error handling');
  } catch (error) {
    next(error); 
  }
});

// ============================================
// SECTION 1.3: Async Bug Debugging - FIXED
// ============================================
/**
 * Fixed /save endpoint
 * 
 * Issues identified and fixed:
 * 1. Missing await - insertOne() is async and wasn't awaited
 * 2. No error handling - errors would crash the server
 * 3. No timestamp - messages should have timestamp for sorting/analytics
 * 4. No validation - missing required fields could cause issues
 * 5. Response sent before operation completes - could send success even if save fails
 */
app.post("/save", async (req, res, next) => {
  try {
    const { from, message, to } = req.body;
    
    // Validation: Check required fields
    if (!from || !message) {
      return res.status(400).json({
        error: "Missing required fields: 'from' and 'message' are required"
      });
    }

    const messageData = {
      from: from,
      to: to || "bot", 
      message: message,
      timestamp: new Date(), 
      status: "delivered" 
    };
    
    const result = await db.collection(COLLECTION_NAME).insertOne(messageData);
    
    if (result.insertedId) {
      res.status(201).json({
        status: "saved",
        id: result.insertedId,
        message: "Message saved successfully"
      });
    } else {
      throw new Error("Failed to save message");
    }
  } catch (error) {
    next(error);
  }
});

// ============================================
// Authentication Routes
// ============================================

/**
 * User Signup
 */
app.post('/api/auth/signup', async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({
        error: 'Username, email, and password are required'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long'
      });
    }

    const usersCollection = db.collection(USERS_COLLECTION);

    const existingUser = await usersCollection.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      return res.status(400).json({
        error: 'User with this email or username already exists'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = {
      username,
      email: email.toLowerCase(),
      password: hashedPassword,
      createdAt: new Date()
    };

    const result = await usersCollection.insertOne(newUser);

    const token = jwt.sign(
      { userId: result.insertedId, username, email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      token,
      user: {
        id: result.insertedId,
        username,
        email
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * User Login
 */
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required'
      });
    }

    const usersCollection = db.collection(USERS_COLLECTION);

    const user = await usersCollection.findOne({
      email: email.toLowerCase()
    });

    if (!user) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    const token = jwt.sign(
      { userId: user._id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get current user (protected route)
 */
app.get('/api/auth/me', authenticateToken, async (req, res, next) => {
  try {
    const usersCollection = db.collection(USERS_COLLECTION);
    const user = await usersCollection.findOne(
      { _id: new ObjectId(req.user.userId) },
      { projection: { password: 0 } }
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    next(error);
  }
});

// ============================================
// Message Routes
// ============================================


/**
 * Get messages with pagination support
 * Query parameters:
 * - page: Page number (default: 1)
 * - limit: Messages per page (default: 50)
 * - sort: Sort order 'asc' or 'desc' (default: 'desc' for latest first)
 */
app.get('/api/messages', authenticateToken, async (req, res, next) => {
  try {
    const collection = db.collection(COLLECTION_NAME);
    
    // Parse query parameters
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const sortOrder = req.query.sort === 'asc' ? 1 : -1; // -1 for desc (latest first)
    
    // Calculate skip for pagination
    const skip = (page - 1) * limit;
    
    // Get total count for pagination info
    const totalMessages = await collection.countDocuments({});
    
    // Fetch messages with pagination
    // Sort by timestamp descending (latest first) by default
    const messages = await collection
      .find({})
      .sort({ timestamp: sortOrder })
      .skip(skip)
      .limit(limit)
      .toArray();
    
    // Calculate pagination metadata
    const totalPages = Math.ceil(totalMessages / limit);
    const hasMore = page < totalPages;
    
    res.json({
      success: true,
      messages: messages,
      pagination: {
        currentPage: page,
        limit: limit,
        totalMessages: totalMessages,
        totalPages: totalPages,
        hasMore: hasMore
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Send message endpoint (protected)
 */
app.post('/api/messages/send', authenticateToken, async (req, res, next) => {
  try {
    const { message, to } = req.body;
    const from = req.user.username;

    if (!message || message.trim() === '') {
      return res.status(400).json({
        error: 'Message cannot be empty'
      });
    }

    const messageData = {
      from: from,
      to: to || "bot",
      message: message.trim(),
      timestamp: new Date(),
      status: "delivered",
      userId: req.user.userId
    };

    const result = await db.collection(COLLECTION_NAME).insertOne(messageData);
    
    messageData._id = result.insertedId;

    io.emit('newMessage', messageData);

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: messageData
    });
  } catch (error) {
    next(error);
  }
});

// Health check route
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

app.use(errorHandler);

// ============================================
// Socket.io Real-Time Messaging
// ============================================
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('joinRoom', (room) => {
    socket.join(room);
    console.log(`User ${socket.id} joined room: ${room}`);
  });

  socket.on('sendMessage', async (messageData) => {
    try {
      const result = await db.collection(COLLECTION_NAME).insertOne({
        ...messageData,
        timestamp: new Date(),
        status: 'delivered'
      });

      messageData._id = result.insertedId;
      messageData.timestamp = new Date();

      // Broadcast to all connected clients
      io.emit('newMessage', messageData);
    } catch (error) {
      console.error('Error saving message via socket:', error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Start server
async function startServer() {
  await connectDB();
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);

  });
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  if (client) {
    await client.close();
  }
  process.exit(0);
});

startServer().catch(console.error);

