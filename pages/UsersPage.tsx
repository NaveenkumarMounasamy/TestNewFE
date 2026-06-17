import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  getUsers, 
  createUser, 
  updateUser, 
  deleteUser, 
  syncUsers 
} from '../services/adminApi';
import type { AdminUserDto } from '../types/api';

type TabStatus = 'all' | 'active' | 'admin' | 'pending' | 'disabled';

export default function UsersPage(): React.ReactElement {
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<TabStatus>('all');
  const [sortBy, setSortBy] = useState<string>('newest');

  // Modals & Drawers state
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showEditDrawer, setShowEditDrawer] = useState<boolean>(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserDto | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState<boolean>(false);
  const [confirmConfig, setConfirmConfig] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
    actionType: 'delete' | 'disable' | 'enable' | 'role';
  } | null>(null);

  // Add User Form state
  const [addName, setAddName] = useState<string>('');
  const [addEmail, setAddEmail] = useState<string>('');
  const [addRole, setAddRole] = useState<string>('User');
  const [formError, setFormError] = useState<string | null>(null);

  // Edit User Form state
  const [editName, setEditName] = useState<string>('');
  const [editRole, setEditRole] = useState<string>('User');
  const [editIsDisabled, setEditIsDisabled] = useState<boolean>(false);

  // Row Dropdown state
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleOutsideClick = () => setActiveDropdownId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch users from API (fetching page 1 with large page size for dashboard view)
      const data = await getUsers(1, 100);
      setUsers(data.items || []);
    } catch (e: any) {
      setError(e.message || 'Failed to fetch directory users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Derived User list with search, filter, and sort
  const processedUsers = useMemo(() => {
    let result = [...users];

    // Search query filter
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(u => 
        u.name.toLowerCase().includes(q) || 
        u.email.toLowerCase().includes(q)
      );
    }

    // Role filter
    if (roleFilter !== 'all') {
      result = result.filter(u => {
        const isAdmin = u.roles?.toLowerCase().includes('admin') ?? false;
        return roleFilter === 'admin' ? isAdmin : !isAdmin;
      });
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter(u => {
        const isPending = !u.lastLogin;
        const isDisabled = u.isDisabled ?? false;
        const isActive = u.lastLogin && !u.isDisabled;

        if (statusFilter === 'active') return isActive;
        if (statusFilter === 'pending') return isPending;
        if (statusFilter === 'disabled') return isDisabled;
        if (statusFilter === 'admin') return u.roles?.toLowerCase().includes('admin') ?? false;
        return true;
      });
    }

    // Sorting
    result.sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'name-asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'name-desc') {
        return b.name.localeCompare(a.name);
      }
      if (sortBy === 'last-active') {
        const timeA = a.lastLogin ? new Date(a.lastLogin).getTime() : 0;
        const timeB = b.lastLogin ? new Date(b.lastLogin).getTime() : 0;
        return timeB - timeA;
      }
      return 0;
    });

    return result;
  }, [users, searchQuery, roleFilter, statusFilter, sortBy]);

  // Calculate statistics
  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter(u => u.roles?.toLowerCase().includes('admin')).length;
    const active = users.filter(u => u.lastLogin && !u.isDisabled).length;
    const pending = users.filter(u => !u.lastLogin).length;

    return { total, admins, active, pending };
  }, [users]);

  // Actions
  const handleSyncAzure = async () => {
    setSyncing(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const res = await syncUsers();
      setSuccessMessage(res.message);
      await loadUsers();
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (e: any) {
      setError(e.message || 'Sync with Azure Active Directory failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!addName.trim() || !addEmail.trim()) {
      setFormError('Please enter both name and email.');
      return;
    }
    if (!addEmail.includes('@')) {
      setFormError('Please enter a valid email address.');
      return;
    }

    try {
      await createUser({
        name: addName,
        email: addEmail,
        roles: addRole
      });
      setSuccessMessage(`Successfully invited ${addName} and synced with Azure AD.`);
      setShowAddModal(false);
      // reset form
      setAddName('');
      setAddEmail('');
      setAddRole('User');
      await loadUsers();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      setFormError(err.message || 'Failed to create user.');
    }
  };

  const openEditDrawer = (user: AdminUserDto) => {
    setSelectedUser(user);
    setEditName(user.name);
    setEditRole(user.roles?.includes('Admin') ? 'Admin' : 'User');
    setEditIsDisabled(user.isDisabled ?? false);
    setShowEditDrawer(true);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    try {
      await updateUser(selectedUser.id, {
        name: editName,
        roles: editRole,
        isDisabled: editIsDisabled
      });
      setSuccessMessage(`Successfully updated settings for ${editName}.`);
      setShowEditDrawer(false);
      await loadUsers();
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to update user.');
    }
  };

  const triggerConfirm = (
    title: string,
    message: string,
    actionType: 'delete' | 'disable' | 'enable' | 'role',
    onConfirm: () => void
  ) => {
    setConfirmConfig({ title, message, actionType, onConfirm });
    setShowConfirmDialog(true);
  };

  const handleDeleteUserClick = (user: AdminUserDto) => {
    triggerConfirm(
      'Remove User Access',
      `Are you sure you want to delete ${user.name}? This will mark their profile as deleted and terminate their sessions.`,
      'delete',
      async () => {
        try {
          await deleteUser(user.id);
          setSuccessMessage(`User ${user.name} was successfully removed.`);
          await loadUsers();
          setTimeout(() => setSuccessMessage(null), 4000);
        } catch (e: any) {
          setError(e.message || 'Failed to delete user.');
        }
      }
    );
  };

  const handleToggleDisableClick = (user: AdminUserDto) => {
    const isCurrentlyDisabled = user.isDisabled ?? false;
    const actionText = isCurrentlyDisabled ? 'Enable' : 'Disable';
    triggerConfirm(
      `${actionText} User Account`,
      `Are you sure you want to ${actionText.toLowerCase()} access for ${user.name}?`,
      isCurrentlyDisabled ? 'enable' : 'disable',
      async () => {
        try {
          await updateUser(user.id, {
            name: user.name,
            roles: user.roles || 'User',
            isDisabled: !isCurrentlyDisabled
          });
          setSuccessMessage(`User account for ${user.name} is now ${isCurrentlyDisabled ? 'Active' : 'Disabled'}.`);
          await loadUsers();
          setTimeout(() => setSuccessMessage(null), 4000);
        } catch (e: any) {
          setError(e.message || 'Failed to toggle user status.');
        }
      }
    );
  };

  const handleRoleToggleClick = (user: AdminUserDto) => {
    const isCurrentlyAdmin = user.roles?.includes('Admin') ?? false;
    const nextRole = isCurrentlyAdmin ? 'User' : 'Admin';
    triggerConfirm(
      'Change Directory Role',
      `Are you sure you want to promote/demote ${user.name} to "${nextRole}"?`,
      'role',
      async () => {
        try {
          await updateUser(user.id, {
            name: user.name,
            roles: nextRole,
            isDisabled: user.isDisabled ?? false
          });
          setSuccessMessage(`Successfully updated ${user.name} role to ${nextRole}.`);
          await loadUsers();
          setTimeout(() => setSuccessMessage(null), 4000);
        } catch (e: any) {
          setError(e.message || 'Failed to change user role.');
        }
      }
    );
  };

  const getStatusBadge = (user: AdminUserDto) => {
    const isPending = !user.lastLogin;
    const isDisabled = user.isDisabled ?? false;

    if (isDisabled) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-red-50 text-red-700 dark:bg-red-950/20 dark:text-red-400 border border-red-200/55 dark:border-red-900/40">
          <span className="size-1.5 rounded-full bg-red-500"></span>
          Disabled
        </span>
      );
    }
    if (isPending) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 border border-amber-200/55 dark:border-amber-900/40">
          <span className="size-1.5 rounded-full bg-amber-500 animate-pulse"></span>
          Invited
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 border border-emerald-200/55 dark:border-emerald-900/40">
        <span className="size-1.5 rounded-full bg-emerald-500"></span>
        Active
      </span>
    );
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 sm:py-8 w-full animate-in fade-in duration-500">
      
      {/* Upper Status Notifications */}
      {successMessage && (
        <motion.div 
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          className="mb-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50 flex items-center gap-3 text-emerald-800 dark:text-emerald-400 shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px]">verified</span>
          <p className="text-sm font-semibold">{successMessage}</p>
        </motion.div>
      )}

      {error && (
        <motion.div 
          initial={{ opacity: 0, y: -15 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -15 }}
          className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/50 flex items-center gap-3 text-rose-700 dark:text-rose-450 shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px]">error</span>
          <p className="text-sm font-semibold">{error}</p>
        </motion.div>
      )}

      {/* Header section */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">Identity Control</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Directory Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Provision user records, toggle administrative privileges, and sync credentials directly with Microsoft Entra ID.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSyncAzure}
            disabled={syncing}
            className="flex items-center gap-2 px-4 py-2 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg text-slate-700 dark:text-slate-200 text-xs font-bold transition-all disabled:opacity-50 shadow-sm"
          >
            <span className={`material-symbols-outlined text-[18px] ${syncing ? 'animate-spin' : ''}`}>sync</span>
            {syncing ? 'Syncing...' : 'Sync Azure AD'}
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/10"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            Add User
          </button>
        </div>
      </div>

      {/* Stats Cards Section */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Directory Users', value: stats.total, icon: 'groups', color: 'text-indigo-500', bg: 'bg-indigo-50/40 dark:bg-indigo-950/10' },
          { label: 'System Administrators', value: stats.admins, icon: 'admin_panel_settings', color: 'text-purple-500', bg: 'bg-purple-50/40 dark:bg-purple-950/10' },
          { label: 'Active Sessions', value: stats.active, icon: 'task_alt', color: 'text-emerald-500', bg: 'bg-emerald-50/40 dark:bg-emerald-950/10' },
          { label: 'Invited / Pending', value: stats.pending, icon: 'mark_email_unread', color: 'text-amber-500', bg: 'bg-amber-50/40 dark:bg-amber-950/10' },
        ].map((card, idx) => (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            key={card.label} 
            className={`p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-4 shadow-sm hover:shadow-md transition-all`}
          >
            <div className={`size-10 rounded-xl ${card.bg} flex items-center justify-center`}>
              <span className={`material-symbols-outlined ${card.color} text-2xl`}>{card.icon}</span>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{card.label}</p>
              <p className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-0.5">{loading ? '...' : card.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Filters and Search panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl p-5 mb-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <span className="material-symbols-outlined text-slate-400 text-[20px] absolute left-3.5 top-1/2 -translate-y-1/2">search</span>
          <input
            type="text"
            placeholder="Search users by name or email address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 dark:text-white"
          />
        </div>

        {/* Filters Group */}
        <div className="flex flex-wrap items-center gap-3">
          
          {/* Status Tab Group */}
          <div className="flex p-1 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200/60 dark:border-slate-800">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'admin', label: 'Admins' },
              { id: 'pending', label: 'Pending' },
              { id: 'disabled', label: 'Disabled' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as TabStatus)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  statusFilter === tab.id 
                    ? 'bg-white dark:bg-slate-800 text-indigo-650 dark:text-indigo-400 shadow-sm' 
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Sort By Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">Sort</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-slate-50 dark:bg-slate-950 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 outline-none dark:text-white cursor-pointer"
            >
              <option value="newest">Newest Joined</option>
              <option value="oldest">Oldest Joined</option>
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
              <option value="last-active">Last Active</option>
            </select>
          </div>

        </div>

      </div>

      {/* Main Table view */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center text-slate-500 gap-4">
            <div className="size-8 border-[3px] border-slate-200 border-t-indigo-650 rounded-full animate-spin"></div>
            <p className="text-sm font-semibold">Retrieving directory records...</p>
          </div>
        ) : processedUsers.length === 0 ? (
          <div className="py-24 text-center flex flex-col items-center justify-center gap-3">
            <span className="material-symbols-outlined text-4xl text-slate-300">group_off</span>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No matching users found</p>
            <p className="text-xs text-slate-450">Try broadening your search or sync settings.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/25 text-[11px] font-black uppercase tracking-wider text-slate-400">
                  <th className="py-4 px-6">User</th>
                  <th className="py-4 px-6">Directory Email</th>
                  <th className="py-4 px-6">Access Role</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6">Last login</th>
                  <th className="py-4 px-6">Created on</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {processedUsers.map((user) => (
                  <tr 
                    key={user.id} 
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors group"
                  >
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        {user.avatarUrl ? (
                          <img 
                            src={user.avatarUrl} 
                            alt={user.name} 
                            className="size-8.5 rounded-full object-cover border border-slate-100 dark:border-slate-800"
                          />
                        ) : (
                          <div className="size-8.5 rounded-full bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 font-bold text-xs flex items-center justify-center border border-indigo-100/40 dark:border-indigo-900/30">
                            {getInitials(user.name)}
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-sm text-slate-800 dark:text-slate-100 group-hover:text-indigo-650 dark:group-hover:text-indigo-400 transition-colors">{user.name}</p>
                          <span className="text-[10px] text-slate-400 font-medium">{user.id.split('-')[0]}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6 font-semibold text-xs text-slate-600 dark:text-slate-350">{user.email}</td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                        user.roles?.includes('Admin') 
                          ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' 
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}>
                        {user.roles?.includes('Admin') ? 'Administrator' : 'User'}
                      </span>
                    </td>
                    <td className="py-4 px-6">{getStatusBadge(user)}</td>
                    <td className="py-4 px-6 text-xs text-slate-500 font-semibold">
                      {user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : 'Never logged in'}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-500 font-semibold">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right relative">
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveDropdownId(activeDropdownId === user.id ? null : user.id);
                        }}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[20px]">more_vert</span>
                      </button>

                      {/* Dropdown Action Menu */}
                      <AnimatePresence>
                        {activeDropdownId === user.id && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: -10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: -10 }}
                            className="absolute right-6 top-12 z-40 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden py-1 text-left"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                openEditDrawer(user);
                                setActiveDropdownId(null);
                              }}
                              className="w-full px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                            >
                              <span className="material-symbols-outlined text-sm">edit</span>
                              Edit Details
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleRoleToggleClick(user);
                                setActiveDropdownId(null);
                              }}
                              className="w-full px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                            >
                              <span className="material-symbols-outlined text-sm">admin_panel_settings</span>
                              {user.roles?.includes('Admin') ? 'Demote to User' : 'Promote to Admin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleToggleDisableClick(user);
                                setActiveDropdownId(null);
                              }}
                              className="w-full px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
                            >
                              <span className="material-symbols-outlined text-sm">block</span>
                              {user.isDisabled ? 'Enable Account' : 'Disable Account'}
                            </button>
                            <div className="h-px bg-slate-100 dark:bg-slate-800 my-1"></div>
                            <button
                              type="button"
                              onClick={() => {
                                handleDeleteUserClick(user);
                                setActiveDropdownId(null);
                              }}
                              className="w-full px-4 py-2.5 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 flex items-center gap-2"
                            >
                              <span className="material-symbols-outlined text-sm">delete</span>
                              Delete Account
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* Add User Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/10">
                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-indigo-500">person_add</span>
                  Invite Directory User
                </h3>
                <button 
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="size-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>

              <form onSubmit={handleAddUser} className="p-6 space-y-4">
                {formError && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 rounded-xl text-red-700 dark:text-red-400 text-xs font-semibold">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-450 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vishal Gopalakrishnan"
                    value={addName}
                    onChange={(e) => setAddName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-450 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. name@athen.club"
                    value={addEmail}
                    onChange={(e) => setAddEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-450 mb-1">Directory Access Role</label>
                  <div className="grid grid-cols-2 gap-3 mt-1.5">
                    {[
                      { id: 'User', title: 'Regular User', desc: 'Can chat and view basic dashboards' },
                      { id: 'Admin', title: 'Administrator', desc: 'Full operations & override access' }
                    ].map(role => (
                      <div
                        key={role.id}
                        onClick={() => setAddRole(role.id)}
                        className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                          addRole === role.id 
                            ? 'border-indigo-600 bg-indigo-50/20 dark:bg-indigo-950/15' 
                            : 'border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{role.title}</p>
                        <p className="text-[10px] text-slate-450 mt-1 leading-normal">{role.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-700 dark:text-slate-350 text-xs font-bold transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-indigo-650 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/10"
                  >
                    Send Invite
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit User Drawer */}
      <AnimatePresence>
        {showEditDrawer && selectedUser && (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-250 dark:border-slate-800 shadow-2xl flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/10">
                <div>
                  <h3 className="font-black text-slate-900 dark:text-white text-base">Edit Directory User</h3>
                  <p className="text-[11px] text-slate-450 mt-0.5">{selectedUser.email}</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setShowEditDrawer(false)}
                  className="size-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>

              <form onSubmit={handleUpdateUser} className="p-6 space-y-6 flex-1 overflow-y-auto">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-450 mb-1.5">User Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-450 mb-2">Access Role</label>
                  <div className="space-y-2">
                    {[
                      { id: 'User', title: 'Regular User', desc: 'Can chat and access non-admin features.' },
                      { id: 'Admin', title: 'System Administrator', desc: 'Full access to Operations, Governance, and Probes.' }
                    ].map(role => (
                      <div
                        key={role.id}
                        onClick={() => setEditRole(role.id)}
                        className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex items-start gap-3 ${
                          editRole === role.id 
                            ? 'border-indigo-600 bg-indigo-50/20 dark:bg-indigo-950/15' 
                            : 'border-slate-150 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700'
                        }`}
                      >
                        <span className={`material-symbols-outlined text-[18px] mt-0.5 ${editRole === role.id ? 'text-indigo-650 dark:text-indigo-400' : 'text-slate-400'}`}>
                          {editRole === role.id ? 'radio_button_checked' : 'radio_button_unchecked'}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{role.title}</p>
                          <p className="text-[10px] text-slate-450 mt-0.5 leading-normal">{role.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800 rounded-2xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-250">Disable User Account</h4>
                      <p className="text-[10px] text-slate-450 mt-0.5 pr-4 leading-normal">Temporarily revoke this user's platform access without deleting database associations.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditIsDisabled(!editIsDisabled)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        editIsDisabled ? 'bg-red-500' : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    >
                      <span className={`pointer-events-none inline-block size-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        editIsDisabled ? 'translate-x-4' : 'translate-x-0'
                      }`} />
                    </button>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-150 dark:border-slate-800 flex justify-end gap-3 mt-auto">
                  <button
                    type="button"
                    onClick={() => setShowEditDrawer(false)}
                    className="px-4 py-2 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-700 dark:text-slate-350 text-xs font-bold transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-indigo-650 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/10"
                  >
                    Save Changes
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Dialog Modal */}
      <AnimatePresence>
        {showConfirmDialog && confirmConfig && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6"
            >
              <div className="flex items-center gap-3 text-amber-500 mb-3">
                <span className="material-symbols-outlined text-3xl">warning</span>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base">{confirmConfig.title}</h3>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-normal mb-6">
                {confirmConfig.message}
              </p>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowConfirmDialog(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-700 dark:text-slate-350 text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    confirmConfig.onConfirm();
                    setShowConfirmDialog(false);
                  }}
                  className={`px-4 py-2 rounded-lg text-white text-xs font-bold transition-all shadow-md ${
                    confirmConfig.actionType === 'delete' 
                      ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-650/15' 
                      : confirmConfig.actionType === 'disable'
                      ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-650/15'
                      : 'bg-indigo-650 hover:bg-indigo-700 shadow-indigo-650/15'
                  }`}
                >
                  Confirm Action
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
