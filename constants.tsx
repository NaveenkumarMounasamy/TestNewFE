
import React from 'react';

export const COLORS = {
  primary: '#2C097F',
  success: '#10b981',
  error: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
};

export const Icons = {
  Microsoft: () => (
    <svg className="size-5" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg">
      <path d="M0 0H10V10H0V0Z" fill="#F25022"></path>
      <path d="M11 0H21V10H11V0Z" fill="#7FBA00"></path>
      <path d="M0 11H10V21H0V11Z" fill="#00A4EF"></path>
      <path d="M11 11H21V21H11V11Z" fill="#FFB900"></path>
    </svg>
  ),
  AthenIQ: () => (
    <svg className="size-7" fill="none" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <path d="M8.57829 8.57829C5.52816 11.6284 3.451 15.5145 2.60947 19.7452C1.76794 23.9758 2.19984 28.361 3.85056 32.3462C5.50128 36.3314 8.29667 39.7376 11.8832 42.134C15.4698 44.5305 19.6865 45.8096 24 45.8096C28.3135 45.8096 32.5302 44.5305 36.1168 42.134C39.7033 39.7375 42.4987 36.3314 44.1494 32.3462C45.8002 28.361 46.2321 23.9758 45.3905 19.7452C44.549 15.5145 42.4718 11.6284 39.4217 8.57829L24 24L8.57829 8.57829Z" fill="currentColor"></path>
    </svg>
  )
};

export const GENERAL_PROMPTS = [
  "What is AthenIQ?",
  "How can I create a new session?",
  "How do I submit feedback?",
  "What is the storage limit?",
  "How do I clear my chat history?",
];

export const GENERAL_PROMPT_RESPONSES: Record<string, string> = {

  // -------------------------
  // 👋 Greetings & Small Talk
  // -------------------------

  "hi": "Hello 👋 How can I assist you today?",
  "hello": "Hi there 👋 What would you like to know?",
  "hey": "Hey 😊 How can I help you today?",
  "good morning": "Good morning ☀️ How can I assist you?",
  "good afternoon": "Good afternoon 😊 What can I help you with?",
  "good evening": "Good evening 🌙 How may I assist you?",
  "how are you": "I'm functioning perfectly and ready to help you 😄",
  "how are you?": "I'm functioning perfectly and ready to help you 😄",

  // -------------------------
  // 🤖 Identity Questions
  // -------------------------

  "what is your name": "I am AthenIQ AI, your enterprise knowledge assistant.",
  "what is your name?": "I am AthenIQ AI, your enterprise knowledge assistant.",
  "who are you": "I am AthenIQ AI, designed to help you with enterprise knowledge and documentation.",
  "who are you?": "I am AthenIQ AI, designed to help you with enterprise knowledge and documentation.",
  "what can you do": "I can help answer questions, retrieve enterprise knowledge, and assist with policies and documentation.",
  "what can you do?": "I can help answer questions, retrieve enterprise knowledge, and assist with policies and documentation.",

  // -------------------------
  // 🏢 Platform Basics
  // -------------------------

  "what is atheniq": "AthenIQ is an AI-powered enterprise assistant that helps users retrieve policy and document-based knowledge.",
  "how do i start": "Simply type your question in the input box and press Enter.",
  "how do i create a new session": "Click on 'New Session' in the sidebar to start a fresh conversation.",
  "how do i clear chat history": "Click the 'Clear' button at the top of the chat window.",
  "how do i switch sessions": "Open the sidebar and select a session from the Recent Sessions list.",
  "is my chat history saved": "Yes, chat history is saved per session and can be accessed later.",
  "how secure is my data": "All conversations are protected under enterprise security policies.",
  "who can see my conversations": "Access is restricted according to enterprise role-based permissions.",

  // -------------------------
  // 📁 Documents & Features
  // -------------------------

  "can i upload documents": "Yes, you can attach documents using the attachment icon.",
  "what file formats are supported": "Supported formats typically include PDF, DOCX, XLSX, and TXT.",
  "can i download references": "If references are available, you can use the provided download links.",
  "can i edit my message": "Editing previous messages is currently not supported.",
  "can i share this session": "Use the Share button at the top of the chat window.",
  "what model are you using": "This platform uses enterprise GPT-based AI models.",

"how can i create a new session":
  "To create a new session, click the 'New Session' button in the sidebar. This will start a fresh conversation.",

"how do i submit feedback":
  "You can submit feedback by clicking the 👍 or 👎 buttons below an AI response. For negative feedback, you may also add a comment explaining the reason.",

"what is the storage limit":
  "The enterprise storage limit depends on your organization's configuration. You can see your current usage in the sidebar storage section.",

"how do i clear my chat history":
  "Click the 'Clear' button at the top of the chat window to remove all messages from the current session.",

  // -------------------------
  // ⚙️ System & Limits
  // -------------------------

  "is there a usage limit": "Usage limits depend on your organization's subscription plan.",
  "how accurate are the answers": "Responses are AI-generated and should be verified for critical decisions.",
  "why is the response slow": "Response time depends on system load and question complexity.",
  "why am i seeing an error": "This may be due to network or server issues. Please try again.",
  "how long are sessions stored": "Session retention depends on enterprise data retention policies.",
  "is this connected to the internet": "The AI primarily retrieves information from approved enterprise sources.",

  // -------------------------
  // 👍 Feedback
  // -------------------------

  "how do i give feedback": "Use the thumbs up or thumbs down buttons below AI responses.",
  "what happens to my feedback": "Feedback helps improve system performance and accuracy.",

  // -------------------------
  // 🧑‍💻 Support
  // -------------------------

  "how do i contact support": "Please contact your internal IT or system administrator for assistance.",
};