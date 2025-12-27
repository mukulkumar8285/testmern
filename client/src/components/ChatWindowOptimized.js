import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import './ChatWindow.css';



const MESSAGES_PER_PAGE = 50;

const ChatWindowOptimized = () => {
  const [messages, setMessages] = useState([]); // All loaded messages
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalMessages, setTotalMessages] = useState(0);
  const chatContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const observerRef = useRef(null);
  const previousScrollHeight = useRef(0);

  useEffect(() => {
    fetchMessages(1, true);
  }, []);

  useEffect(() => {
    if (!loadingMore && messages.length > 0) {
      scrollToBottom();
    }
  }, [messages.length, loadingMore]);

  /**
   * Fetch messages from backend with pagination
   * @param {number} page - Page number to fetch
   * @param {boolean} isInitial - Whether this is the initial load
   */
  const fetchMessages = async (page = 1, isInitial = false) => {
    try {
      if (isInitial) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      // Fetch messages sorted by timestamp descending (latest first)
      const response = await axios.get('/api/messages', {
        params: {
          page: page,
          limit: MESSAGES_PER_PAGE,
          sort: 'desc' // Latest messages first
        }
      });

      if (response.data.success) {
        const newMessages = response.data.messages || [];
        const pagination = response.data.pagination || {};

        if (isInitial) {
          // Initial load: replace all messages
          // Sort ascending for display (oldest to newest)
          const sorted = [...newMessages].sort(
            (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
          );
          setMessages(sorted);
        } else {
          // Loading older messages: prepend to existing messages
          // New messages are older, so prepend them
          const sorted = [...newMessages].sort(
            (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
          );
          setMessages(prev => [...sorted, ...prev]);
        }

        setHasMore(pagination.hasMore || false);
        setTotalMessages(pagination.totalMessages || 0);
        setCurrentPage(page);
      }
    } catch (err) {
      console.error('Error fetching messages:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  /**
   * Load more older messages (next page)
   */
  const loadMoreMessages = useCallback(() => {
    if (loadingMore || !hasMore) return;

    // Save scroll position before loading
    const container = chatContainerRef.current;
    if (container) {
      previousScrollHeight.current = container.scrollHeight;
    }

    // Fetch next page
    fetchMessages(currentPage + 1, false);
  }, [loadingMore, hasMore, currentPage]);

  /**
   * Restore scroll position after loading older messages
   */
  useEffect(() => {
    if (loadingMore === false && previousScrollHeight.current > 0) {
      const container = chatContainerRef.current;
      if (container) {
        const newScrollHeight = container.scrollHeight;
        const scrollDifference = newScrollHeight - previousScrollHeight.current;
        container.scrollTop = scrollDifference;
        previousScrollHeight.current = 0;
      }
    }
  }, [loadingMore, messages.length]);

  /**
   * Intersection Observer to detect when user scrolls to top
   * When trigger element becomes visible, load more older messages
   */
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore) {
          loadMoreMessages();
        }
      },
      { threshold: 0.1 }
    );

    if (observerRef.current) {
      observer.observe(observerRef.current);
    }

    return () => {
      if (observerRef.current) {
        observer.unobserve(observerRef.current);
      }
    };
  }, [hasMore, loadingMore, loadMoreMessages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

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

  return (
    <div className="chat-window">
      <div className="chat-header">
        <h2>Chat Messages (Optimized with Pagination)</h2>
        <div className="header-info">
          Showing {messages.length} of {totalMessages || '...'} messages
        </div>
      </div>
      
      <div className="chat-container" ref={chatContainerRef}>
        {/* Load more trigger at the top - when visible, load older messages */}
        {hasMore && (
          <div ref={observerRef} className="load-more-trigger">
            {loadingMore ? (
              <div className="loading-more">Loading older messages...</div>
            ) : (
              <div className="load-more-hint">Scroll up to load more messages</div>
            )}
          </div>
        )}

        {messages.length === 0 && !loading ? (
          <div className="no-messages">No messages yet. Start chatting!</div>
        ) : (
          messages.map((msg, index) => (
            <div key={msg._id || index} className="message-item">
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
          ))
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <div className="chat-footer">
        <div className="message-count">
          Displaying {messages.length} of {totalMessages || '...'} messages
          {hasMore && ' (scroll up for more)'}
          {loadingMore && ' • Loading...'}
        </div>
      </div>
    </div>
  );
};

export default ChatWindowOptimized;
