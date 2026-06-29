import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, X, Send, Sparkles, AlertCircle, RefreshCw, Compass, HelpCircle, Thermometer, ShieldAlert } from 'lucide-react';
import { ChatMessage, NewsPost } from '../types';
import Markdown from 'react-markdown';

interface ChatbotProps {
  currentNews: NewsPost[];
}

export default function Chatbot({ currentNews }: ChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome_msg',
      role: 'model',
      text: 'Ju! Salam! Welcome to **GB NEWS AI Assistant**.\n\nI can provide real-time updates from our news feed, details on the 14 districts, tourism guide, emergency contacts, or help you in Urdu/Shina.\n\nHow can I assist you today?',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      text: textToSend,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Build dynamic news context (Real-Time News Retrieval from Firestore!)
      const latestApprovedPosts = currentNews
        .filter((post) => post.status === 'approved')
        .slice(0, 5)
        .map((post) => `- [${post.category} - ${post.district}] ${post.title}: ${post.content.slice(0, 180)}...`)
        .join('\n');

      const systemPromptContext = latestApprovedPosts
        ? `\n\n[DATABASE NEWS CONTEXT - Use this real-time news data to answer questions about latest happenings]:\n${latestApprovedPosts}`
        : '';

      const finalMessage = `${textToSend}${systemPromptContext}`;

      // Call server API
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: finalMessage,
          history: messages.slice(-10), // Pass recent conversation history
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Server error');
      }

      const data = await response.json();

      const assistantMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'model',
        text: data.text,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (error: any) {
      console.error('Chat error:', error);
      setErrorMsg(error.message || 'Failed to connect to AI server. Please verify API configuration.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSendMessage(input);
    }
  };

  // Preset chips for quick questions
  const presetPrompts = [
    { label: '🏔️ Tourism Guide', text: 'Tell me about tourism in Gilgit-Baltistan. What are the best places to visit in Astore, Skardu, and Hunza?' },
    { label: '📰 Latest News', text: 'What is the latest news in Gilgit-Baltistan from the GB NEWS feed?' },
    { label: '📞 Emergency Contacts', text: 'What are the emergency contacts and medical helplines in Skardu, Gilgit, and Astore districts?' },
    { label: '🌦️ Weather Guide', text: 'Can you provide general weather trends and travel safety advice for Astore Rama pass and Babusar Top in summer?' },
    { label: '✍️ Founder Info', text: 'Who developed this application and what is his vision?' },
  ];

  return (
    <>
      {/* Floating Action Button */}
      <motion.button
        id="chatbot-toggle-btn"
        className="fixed bottom-6 right-6 z-40 p-4 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-2xl shadow-blue-600/30 hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center border border-blue-400/20"
        whileHover={{ y: -2 }}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6 animate-pulse" />}
      </motion.button>

      {/* Chat Window Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="chatbot-drawer"
            className="fixed bottom-24 right-6 z-40 w-[92%] sm:w-[400px] h-[550px] bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          >
            {/* Header */}
            <div className="p-4 bg-gradient-to-r from-slate-900 to-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-500/10 rounded-xl text-blue-400 border border-blue-500/20">
                  <Sparkles className="w-5 h-5 fill-current animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white font-sans flex items-center gap-1.5">
                    GB NEWS AI Chatbot
                    <span className="inline-flex w-2 h-2 rounded-full bg-blue-500" />
                  </h3>
                  <p className="text-[10px] text-slate-400 font-mono">Powered by Gemini 2.5 Flash</p>
                </div>
              </div>
              <button
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 transition"
                onClick={() => setIsOpen(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Message Pane */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-950/40">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-blue-600 text-white rounded-br-none'
                        : 'bg-slate-800 text-slate-200 rounded-bl-none border border-slate-800'
                    }`}
                  >
                    <div className="markdown-body">
                      <Markdown
                        components={{
                          h1: ({ ...props }) => <h1 className="text-sm font-bold text-blue-400 mt-2" {...props} />,
                          h2: ({ ...props }) => <h2 className="text-xs font-bold text-sky-400 mt-1.5" {...props} />,
                          p: ({ ...props }) => <p className="text-xs text-slate-300 leading-relaxed my-1" {...props} />,
                          ul: ({ ...props }) => <ul className="list-disc pl-4 text-xs text-slate-300 my-1 space-y-0.5" {...props} />,
                          li: ({ ...props }) => <li {...props} />,
                          strong: ({ ...props }) => <strong className="font-semibold text-blue-400" {...props} />,
                          code: ({ ...props }) => <code className="bg-slate-950 px-1 py-0.5 rounded text-[10px] font-mono text-blue-300" {...props} />,
                        }}
                      >
                        {msg.text}
                      </Markdown>
                    </div>
                  </div>
                </div>
              ))}

              {/* Loader */}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-slate-800 rounded-2xl px-4 py-3 text-slate-400 flex items-center gap-2 border border-slate-800 rounded-bl-none">
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
                    <span className="text-xs font-mono">Retrieving local databases & generating answer...</span>
                  </div>
                </div>
              )}

              {/* Error Message */}
              {errorMsg && (
                <div className="p-3 bg-rose-950/40 border border-rose-800/30 rounded-xl flex items-start gap-2 text-rose-300 text-xs font-sans">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <div>
                    <span className="font-bold">Execution Warning:</span> {errorMsg}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick chips (only shows when user has started or conversations are quiet) */}
            <div className="px-4 py-2 bg-slate-950 border-t border-slate-900 overflow-x-auto flex gap-2 shrink-0 scrollbar-none">
              {presetPrompts.map((chip, idx) => (
                <button
                  key={idx}
                  className="px-2.5 py-1 text-[10px] font-medium bg-slate-900 border border-slate-800 text-slate-300 rounded-full hover:bg-blue-950 hover:border-blue-700/50 hover:text-blue-400 whitespace-nowrap transition cursor-pointer"
                  onClick={() => handleSendMessage(chip.text)}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Input Form */}
            <div className="p-4 bg-slate-950 border-t border-slate-900 flex items-center gap-2">
              <input
                type="text"
                placeholder="Ask about Astore, Skardu, weather, tourism..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-sans"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                disabled={isLoading}
              />
              <button
                className={`p-2.5 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  input.trim() && !isLoading
                    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
                onClick={() => handleSendMessage(input)}
                disabled={!input.trim() || isLoading}
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
