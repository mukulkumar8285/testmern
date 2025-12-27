/**
 * SECTION 1.1: Complex MongoDB Aggregation Query
 * 
 * This query can be run directly in MongoDB shell or MongoDB Compass
 * 
 * Database: chatdb
 * Collection: messages
 * 
 * Returns:
 * - Total number of messages received in the last 24 hours
 * - Top 3 users (by from) who sent the most messages in that period
 */

db.messages.aggregate([
  // Stage 1: Filter messages from last 24 hours
  {
    $match: {
      timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      to: "bot" // Only messages received by bot
    }
  },
  // Stage 2: Group by user and count messages
  {
    $group: {
      _id: "$from",
      messageCount: { $sum: 1 }
    }
  },
  // Stage 3: Sort by message count descending
  {
    $sort: { messageCount: -1 }
  },
  // Stage 4: Project to get total count and top 3 users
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
  // Stage 5: Reshape the output
  {
    $project: {
      totalMessages: { $ifNull: [{ $arrayElemAt: ["$totalMessages.total", 0] }, 0] },
      topUsers: 1
    }
  }
]);

/**
 * Alternative simpler approach (if you prefer separate queries):
 */

// Query 1: Total messages in last 24 hours
db.messages.countDocuments({
  timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  to: "bot"
});

// Query 2: Top 3 users
db.messages.aggregate([
  {
    $match: {
      timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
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
    $limit: 3
  },
  {
    $project: {
      _id: 0,
      user: "$_id",
      messageCount: 1
    }
  }
]);

