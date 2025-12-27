import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import io from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import './ChatWindow.css';

/**
 * Real-Time Chat Window with WebSocket Support
 * 
 * Features:
 * - Fetches all messages from /api/messages on mount
 * - Displays messages sorted by timestamp
 * - Automatically scrolls to latest message when new ones are added
 * - Real-time message updates via Socket.io
 * - Send messages functionality
 */
const ChatWindow = () => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  const socketRef = useRef(null);
  const { user, logout } = useAuth();

  // Initialize Socket.io connection
  useEffect(() => {
    socketRef.current = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000');

    // Listen for new messages
    socketRef.current.on('newMessage', (message) => {
      setMessages((prev) => {
        // Avoid duplicates
        const exists = prev.some((msg) => msg._id?.toString() === message._id?.toString());
        if (exists) return prev;
        return [...prev, message].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
      });
    });

    // Handle connection errors
    socketRef.current.on('error', (error) => {
      console.error('Socket error:', error);
      setError('Connection error. Please refresh the page.');
    });

    // Cleanup on unmount
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Fetch messages on component mount
  useEffect(() => {
    fetchMessages();
  }, []);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  /**
   * Fetches all messages from the API
   */
  const fetchMessages = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axios.get('/api/messages');
      
      if (response.data.success) {
        setMessages(response.data.messages || []);
      } else {
        setError('Failed to fetch messages');
      }
    } catch (err) {
      console.error('Error fetching messages:', err);
      setError('Error loading messages. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Scrolls to the bottom of the chat window
   * Uses smooth scrolling for better UX
   */
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  /**
   * Sends a new message
   */
  const handleSendMessage = async (e) => {
    e.preventDefault();
    
    if (!newMessage.trim() || sending) return;

    const messageText = newMessage.trim();
    setNewMessage('');
    setSending(true);

    try {
      const response = await axios.post('/api/messages/send', {
        message: messageText,
        to: 'bot'
      });

      if (response.data.success) {
      }
    } catch (err) {
      console.error('Error sending message:', err);
      setError('Failed to send message. Please try again.');
      setNewMessage(messageText); // Restore message text
    } finally {
      setSending(false);
    }
  };

  /**
   * Formats timestamp for display
   */
  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="chat-window">
        <div className="loading">Loading messages...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="chat-window">
        <div className="error">{error}</div>
        <button onClick={fetchMessages} className="retry-button">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="chat-window">
      <div className="chat-header">
        <div>
          <h2>Chat Messages</h2>
          <div className="user-info">Logged in as: <strong>{user?.username}</strong></div>
        </div>
        <div className="header-actions">
          <button onClick={fetchMessages} className="refresh-button">
            Refresh
          </button>
          <button onClick={logout} className="logout-button">
            Logout
          </button>
        </div>
      </div>
      
      <div className="chat-container" ref={chatContainerRef}>
        {messages.length === 0 ? (
          <div className="no-messages">No messages yet. Start chatting!</div>
        ) : (
          messages.map((msg, index) => {
            const isOwnMessage = msg.from === user?.username;
            return (
              <div
                key={msg._id || index}
                className={`message-item ${isOwnMessage ? 'own-message' : ''}`}
              >
                <div className="message-header">
                  <span className="message-from">
                    {msg.from === 'bot' ? '🤖 Bot' : `👤 ${msg.from}`}
                  </span>
                  <span className="message-timestamp">
                    {formatTimestamp(msg.timestamp)}
                  </span>
                </div>
                <div className="message-content">{msg.message}</div>
                {msg.status && (
                  <div className="message-status">Status: {msg.status}</div>
                )}
              </div>
            );
          })
        )}
        {/* Invisible element at the bottom for scrolling reference */}
        <div ref={messagesEndRef} />
      </div>
      
      {/* Message Input Form */}
      <form onSubmit={handleSendMessage} className="message-input-container">
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type your message..."
          className="message-input"
          disabled={sending}
        />
        <button
          type="submit"
          className="send-button"
          disabled={!newMessage.trim() || sending}
        >
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
      
      <div className="chat-footer">
        <div className="message-count">
          Total Messages: {messages.length}
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;

