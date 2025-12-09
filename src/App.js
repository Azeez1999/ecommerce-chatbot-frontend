import { useState, useRef, useEffect } from "react";
import axios from "axios";
import "./App.css";

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [messageSource, setMessageSource] = useState(null);
  const [products, setProducts] = useState([]);
  const chatBoxRef = useRef(null);
  const [sessionId, setSessionId] = useState(null);

  const sendMessage = async (eOrMessage) => {
    let overrideMessage;
    if (typeof eOrMessage === "string") overrideMessage = eOrMessage;
    if (eOrMessage && eOrMessage.preventDefault) eOrMessage.preventDefault();

    const textToSend = (overrideMessage !== undefined ? overrideMessage : input).toString();
    if (!textToSend.trim() || isLoading) return;

    const newMessage = { sender: "user", text: textToSend, timestamp: new Date() };
    setMessages((prev) => [...prev, newMessage]);
    setIsLoading(true);

    try {
      const res = await axios.post("http://localhost:5000/api/chatbot/ask", {
        message: textToSend,
        sessionId,
      });

      const botText = res?.data?.reply || "Sorry, no reply received.";
      const source = res?.data?.source || "ai";
      
      const botMessage = { 
        sender: "bot", 
        text: botText, 
        timestamp: new Date(),
        source: source,
        order: res?.data?.order,
        intent: res?.data?.intent
      };
      setMessages((prev) => [...prev, botMessage]);
      setMessageSource(source);

      // If order data included, show formatted card
      if (res?.data?.order) {
        const o = res.data.order;
        const orderCard = {
          sender: "bot-card",
          type: "order",
          data: o,
          timestamp: new Date()
        };
        setMessages((prev) => [...prev, orderCard]);
      }
    } catch (err) {
      console.error("chat request error:", err);
      const botText = err?.response?.data?.reply || err?.response?.data?.error || "Sorry, something went wrong. Please try again later.";
      const botMessage = { sender: "bot", text: botText, timestamp: new Date(), source: "error" };
      setMessages((prev) => [...prev, botMessage]);
    } finally {
      setIsLoading(false);
      setInput("");
    }
  };

  // Fetch suggestions and products on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const faqRes = await axios.get("http://localhost:5000/api/chatbot/faq");
        if (mounted && faqRes?.data?.questions) setSuggestions(faqRes.data.questions);

        const productsRes = await axios.get("http://localhost:5000/api/chatbot/products");
        if (mounted && productsRes?.data?.products) setProducts(productsRes.data.products);
      } catch (e) {
        // ignore
      }
    })();
    return () => (mounted = false);
  }, []);

  function sendSuggestion(question) {
    sendMessage(question);
  }

  // Auto-scroll when messages update
  useEffect(() => {
    if (!chatBoxRef.current) return;
    setTimeout(() => {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
    }, 0);
  }, [messages]);

  // Session management
  useEffect(() => {
    let sid = localStorage.getItem('chat_session_id');
    if (!sid) {
      sid = `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem('chat_session_id', sid);
    }
    setSessionId(sid);
  }, []);

  const getSourceIcon = (source) => {
    const icons = {
      "order": "📦",
      "faq": "❓",
      "ai": "✨",
      "error": "⚠️"
    };
    return icons[source] || "💬";
  };

  return (
    <div className="app-wrapper">
      <div className="chat-container">
        {/* Header */}
        <div className="header">
          <div className="header-content">
            <div className="header-icon">💬</div>
            <div>
              <h1 className="title">E-commerce Support</h1>
              <p className="subtitle">AI-Powered Customer Service</p>
            </div>
          </div>
          <div className="status-indicator">● Online</div>
        </div>

        {/* Messages Area */}
        <div className="chat-box" ref={chatBoxRef} aria-live="polite">
          {messages.length === 0 && (
            <div className="welcome-section">
              <div className="welcome-icon">👋</div>
              <h2>Welcome to Support Chat</h2>
              <p>How can we help you today?</p>
            </div>
          )}

          {suggestions && suggestions.length > 0 && messages.length === 0 && (
            <div className="suggestions-container">
              <p className="suggestions-label">Popular Questions</p>
              <div className="quick-suggestions" role="list">
                {suggestions.slice(0, 4).map((s, i) => (
                  <button 
                    key={i} 
                    type="button" 
                    className="chip" 
                    onClick={() => sendSuggestion(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, index) => (
            <div key={index} className={`message-wrapper ${msg.sender}`}>
              {msg.sender === "bot-card" && msg.type === "order" && (
                <div className="order-card">
                  <div className="order-header">
                    <span className="order-id">📦 {msg.data.orderId}</span>
                    <span className={`order-status status-${msg.data.status.toLowerCase().replace(' ', '-')}`}>
                      {msg.data.status}
                    </span>
                  </div>
                  <div className="order-details">
                    {msg.data.tracking && (
                      <div className="order-detail-row">
                        <span className="label">Tracking:</span>
                        <span className="value">{msg.data.tracking}</span>
                      </div>
                    )}
                    <div className="order-detail-row">
                      <span className="label">ETA:</span>
                      <span className="value">{msg.data.estimatedDelivery || 'N/A'}</span>
                    </div>
                    {msg.data.items && (
                      <div className="order-detail-row">
                        <span className="label">Items:</span>
                        <span className="value">{msg.data.items.map(it => `${it.qty}x ${it.name}`).join(', ')}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {msg.sender !== "bot-card" && (
                <div className={`message ${msg.sender}`}>
                  <div className="message-content">
                    <div className="message-text">{msg.text}</div>
                    {msg.source && (
                      <div className="message-meta">
                        <span className="source-icon">{getSourceIcon(msg.source)}</span>
                        <span className="source-label">{msg.source}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="message-wrapper bot">
              <div className="message bot">
                <div className="typing-indicator">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <form className="input-area" onSubmit={sendMessage}>
          <div className="input-wrapper">
            <input
              className="input-field"
              type="text"
              placeholder="Type your question here..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              aria-label="Chat message"
            />
            <button 
              className="send-btn" 
              type="submit" 
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
            >
              {isLoading ? (
                <span className="btn-loader"></span>
              ) : (
                <span>→</span>
              )}
            </button>
          </div>
        </form>

        {/* Footer */}
        <div className="footer-section">
          <div className="footer-content">
            <span className="footer-text">Developer by Azeez hamed</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
