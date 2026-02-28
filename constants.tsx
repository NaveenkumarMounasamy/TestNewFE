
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
