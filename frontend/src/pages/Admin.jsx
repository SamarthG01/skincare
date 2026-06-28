// Import React and standard hooks
import React, { useEffect, useState } from 'react';
// Import routing hook for programmatically redirecting unauthorized users
import { useNavigate } from 'react-router-dom';
// Import Axios for API calls to the backend
import axios from 'axios';
// Import Framer Motion for smooth tab transitions and modal animations
import { motion, AnimatePresence } from 'framer-motion';
// Import a suite of Lucide icons for the various dashboard tabs
import { Users, Stethoscope, Activity, FileText, Database, ShieldAlert, Trash2, Check, X, Edit, Plus, AlertCircle } from 'lucide-react';
// Import custom UI components
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';
import TextAreaField from '../components/TextAreaField';

// Define the Admin dashboard component
export default function Admin() {
  const navigate = useNavigate();
  // State to track which tab is currently visible (defaults to 'users')
  const [activeTab, setActiveTab] = useState('users');
  
  // Data states for the various dashboard sections
  const [users, setUsers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [pendingDoctors, setPendingDoctors] = useState([]);
  const [communityPosts, setCommunityPosts] = useState([]);
  const [diseases, setDiseases] = useState([]);
  
  // Global loading state while fetching data for a tab
  const [loading, setLoading] = useState(true);
  // State for the system health ping
  const [systemHealth, setSystemHealth] = useState(null);
  
  // States specifically for the Disease DB CRUD modal
  const [showDiseaseModal, setShowDiseaseModal] = useState(false);
  const [editingDisease, setEditingDisease] = useState(null);
  const [diseaseForm, setDiseaseForm] = useState({ name: '', description: '', symptoms: '', causes: '', risk_factors: '', prevention: '', treatment: '' });
  
  // Server-side pagination states to prevent fetching massive amounts of data at once
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 10;
  
  // Extract the JWT token from local storage
  const token = localStorage.getItem('token');

  // Reset the pagination counter to page 1 whenever the user switches tabs
  useEffect(() => {
    setPage(1);
  }, [activeTab]);

  // Primary effect hook that triggers the data fetch when the component mounts, or when the tab/page changes
  useEffect(() => {
    // Security check: if no token exists, immediately kick them to the login screen
    if (!token) {
      navigate('/login');
      return;
    }
    // Otherwise, fetch the data
    fetchAdminData();
  }, [token, navigate, activeTab, page]);

  // Centralized function to fetch data based on the currently active tab
  const fetchAdminData = async () => {
    try {
      setLoading(true);
      // Calculate the SQL offset based on the current page number
      const skip = (page - 1) * pageSize;
      
      // Use a switch statement to only fetch the data required for the visible tab, saving bandwidth
      switch (activeTab) {
        case 'users':
          // Fetch paginated users
          const usersRes = await axios.get(`/api/admin/users?skip=${skip}&limit=${pageSize}`, { headers: { Authorization: `Bearer ${token}` } });
          setUsers(usersRes.data.items);
          setTotalPages(Math.ceil(usersRes.data.total / pageSize));
          break;
        case 'doctors':
          // Fetch paginated pending doctor verifications
          const doctorsRes = await axios.get(`/api/admin/doctors/pending?skip=${skip}&limit=${pageSize}`, { headers: { Authorization: `Bearer ${token}` } });
          setPendingDoctors(doctorsRes.data.items);
          setTotalPages(Math.ceil(doctorsRes.data.total / pageSize));
          break;
        case 'analytics':
          // Fetch aggregate statistics
          const analyticsRes = await axios.get('/api/admin/analytics', { headers: { Authorization: `Bearer ${token}` } });
          setAnalytics(analyticsRes.data);
          break;
        case 'health':
          // Ping the system health endpoint
          const healthRes = await axios.get('/api/admin/system-health', { headers: { Authorization: `Bearer ${token}` } });
          setSystemHealth(healthRes.data);
          break;
        case 'community':
          // Fetch paginated forum posts for moderation
          const postsRes = await axios.get(`/api/admin/community/posts?skip=${skip}&limit=${pageSize}`, { headers: { Authorization: `Bearer ${token}` } });
          setCommunityPosts(postsRes.data.items);
          setTotalPages(Math.ceil(postsRes.data.total / pageSize));
          break;
        case 'diseases':
          // Fetch paginated disease records
          const diseaseRes = await axios.get(`/api/treatment/disease?skip=${skip}&limit=${pageSize}`, { headers: { Authorization: `Bearer ${token}` } });
          setDiseases(diseaseRes.data.items);
          setTotalPages(Math.ceil(diseaseRes.data.total / pageSize));
          break;
      }
      setLoading(false);
    } catch (error) {
      console.error('Failed to fetch admin data:', error);
      setLoading(false);
    }
  };

  // --- Action Handlers ---

  // Locks a user account, preventing login
  const handleSuspendUser = async (userId) => {
    try {
      await axios.put(`/api/admin/users/${userId}/suspend`, {}, { headers: { Authorization: `Bearer ${token}` } });
      fetchAdminData(); // Refresh list to show updated status
    } catch (error) {
      alert('Failed to suspend user');
    }
  };

  // Unlocks a previously suspended user account
  const handleActivateUser = async (userId) => {
    try {
      await axios.put(`/api/admin/users/${userId}/activate`, {}, { headers: { Authorization: `Bearer ${token}` } });
      fetchAdminData();
    } catch (error) {
      alert('Failed to activate user');
    }
  };

  // Approves a pending doctor registration, granting them elevated dashboard access
  const handleVerifyDoctor = async (doctorId) => {
    try {
      await axios.post(`/api/admin/doctors/${doctorId}/verify`, {}, { headers: { Authorization: `Bearer ${token}` } });
      fetchAdminData();
    } catch (error) {
      alert('Failed to verify doctor');
    }
  };

  // Rejects and deletes a fraudulent doctor registration
  const handleRejectDoctor = async (doctorId) => {
    try {
      await axios.post(`/api/admin/doctors/${doctorId}/reject`, {}, { headers: { Authorization: `Bearer ${token}` } });
      fetchAdminData();
    } catch (error) {
      alert('Failed to reject doctor');
    }
  };

  // Hard deletes a forum post from the database (moderation)
  const handleDeletePost = async (postId) => {
    // Require confirmation to prevent accidental misclicks
    if (!window.confirm("Are you sure you want to delete this post?")) return;
    try {
      await axios.delete(`/api/admin/community/posts/${postId}`, { headers: { Authorization: `Bearer ${token}` } });
      fetchAdminData();
    } catch (error) {
      alert('Failed to delete post');
    }
  };

  // Hard deletes a disease record from the clinical database
  const handleDeleteDisease = async (diseaseId) => {
    if (!window.confirm("Are you sure you want to delete this disease?")) return;
    try {
      await axios.delete(`/api/treatment/admin/disease/${diseaseId}`, { headers: { Authorization: `Bearer ${token}` } });
      fetchAdminData();
    } catch (error) {
      alert('Failed to delete disease');
    }
  };

  // Submits the modal form to either create a new disease or update an existing one
  const handleSaveDisease = async (e) => {
    // Prevent the default HTML form submission reload
    e.preventDefault();
    try {
      if (editingDisease) {
        // If an editing target exists, use PUT to update
        await axios.put(`/api/treatment/admin/disease/${editingDisease.id}`, diseaseForm, { headers: { Authorization: `Bearer ${token}` } });
      } else {
        // Otherwise use POST to create a new record
        await axios.post(`/api/treatment/admin/disease`, diseaseForm, { headers: { Authorization: `Bearer ${token}` } });
      }
      // Close the modal and refresh the table
      setShowDiseaseModal(false);
      fetchAdminData();
    } catch (error) {
      // Alert the user if validation failed on the backend
      alert('Failed to save disease: ' + (error.response?.data?.detail || error.message));
    }
  };

  // Define the configuration array for rendering the tab navigation bar
  const tabs = [
    { id: 'users', label: 'Users', icon: Users },
    { id: 'doctors', label: 'Verification', icon: Stethoscope },
    { id: 'community', label: 'Moderation', icon: ShieldAlert },
    { id: 'diseases', label: 'Diseases DB', icon: Database },
    { id: 'analytics', label: 'Analytics', icon: Activity },
    { id: 'health', label: 'Health', icon: Activity },
  ];

  // Helper function to render standard pagination controls at the bottom of data tables
  const renderPagination = () => {
    // Hide entirely if there's only one page of data
    if (totalPages <= 1) return null;
    return (
      <div className="flex items-center justify-between p-4 border-t border-border bg-surface-hover/50">
        <button 
          // Decrement page, but never go below 1
          onClick={() => setPage(Math.max(1, page - 1))}
          // Disable button visually if already on page 1
          disabled={page === 1}
          className="px-4 py-2 text-sm font-medium text-text-secondary bg-surface border border-border rounded-lg hover:text-text-primary disabled:opacity-50 transition-colors shadow-sm"
        >
          Previous
        </button>
        <span className="text-sm font-medium text-text-secondary">
          Page {page} of {totalPages}
        </span>
        <button 
          // Increment page, but never exceed total pages
          onClick={() => setPage(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          className="px-4 py-2 text-sm font-medium text-text-secondary bg-surface border border-border rounded-lg hover:text-text-primary disabled:opacity-50 transition-colors shadow-sm"
        >
          Next
        </button>
      </div>
    );
  };

  // Define Framer Motion animation states for the tab content swapping
  const contentVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.3 } }
  };

  return (
    // Main container with relative positioning and padding
    <div className="min-h-screen bg-transparent flex flex-col font-sans p-4 sm:p-8 relative">
      <div className="max-w-7xl mx-auto w-full relative z-10">
        
        {/* Page Header */}
        <div className="mb-8 mt-4">
          <h1 className="text-3xl font-semibold text-text-primary tracking-tight">Admin Portal</h1>
          <p className="text-text-secondary mt-1">System management and moderation dashboard.</p>
        </div>

        {/* Horizontal Scrollable Tab Navigation */}
        <div className="flex overflow-x-auto pb-4 mb-6 gap-2 hide-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              // Set the active tab state when clicked
              onClick={() => setActiveTab(tab.id)}
              // Dynamic CSS based on active state (black pill if active, outlined if not)
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'bg-black text-white shadow-md' 
                  : 'bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-surface-hover shadow-sm'
              }`}
            >
              {/* Render the Lucide icon dynamically */}
              <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'text-white/80' : 'text-text-tertiary'}`} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Dynamic Content Area with Animations */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab} // Using the activeTab as the key forces React/Framer to re-mount and animate on change
            variants={contentVariants}
            initial="hidden"
            animate="visible"
            exit="hidden"
          >
            {/* Show a centered spinner while the axios request is resolving */}
            {loading ? (
              <div className="flex justify-center items-center py-20">
                <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <>
                {/* --- USERS TAB CONTENT --- */}
                {activeTab === 'users' && (
                  <GlassCard className="!p-0 overflow-hidden border border-border">
                    <div className="p-6 border-b border-border bg-surface">
                      <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                        <Users className="w-5 h-5 text-accent" />
                        User Management
                      </h2>
                    </div>
                    {/* Add overflow-x-auto to prevent the table from breaking mobile layouts */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-surface-hover">
                          <tr className="border-b border-border text-xs text-text-secondary uppercase tracking-wider">
                            <th className="p-4 font-medium">Name</th>
                            <th className="p-4 font-medium">Email</th>
                            <th className="p-4 font-medium">Role</th>
                            <th className="p-4 font-medium">Status</th>
                            <th className="p-4 font-medium">Joined</th>
                            <th className="p-4 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-surface">
                          {/* Map over the fetched user array */}
                          {users.map(user => (
                            <tr key={user.id} className="hover:bg-surface-hover transition-colors">
                              <td className="p-4 text-sm font-medium text-text-primary">{user.name}</td>
                              <td className="p-4 text-sm text-text-secondary">{user.email}</td>
                              <td className="p-4">
                                {/* Role badge */}
                                <span className="inline-block px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider bg-black/5 text-text-secondary border border-black/10 font-medium">
                                  {user.role}
                                </span>
                              </td>
                              <td className="p-4">
                                {/* Dynamic Status badge (Red if locked, Green if active) */}
                                <span className={`inline-block px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider font-medium border ${user.is_locked ? 'bg-error/10 text-error border-error/20' : 'bg-success/10 text-success border-success/20'}`}>
                                  {user.is_locked ? 'Locked' : 'Active'}
                                </span>
                              </td>
                              <td className="p-4 text-sm text-text-secondary">{new Date(user.created_at).toLocaleDateString()}</td>
                              <td className="p-4 text-right">
                                {/* Toggle action button based on current lock status */}
                                {user.is_locked ? (
                                  <button onClick={() => handleActivateUser(user.id)} className="px-3 py-1.5 text-xs font-medium text-white bg-black hover:bg-gray-800 rounded-lg transition-colors">Activate</button>
                                ) : (
                                  <button onClick={() => handleSuspendUser(user.id)} className="px-3 py-1.5 text-xs font-medium text-error bg-error/10 hover:bg-error/20 border border-error/20 rounded-lg transition-colors">Suspend</button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {/* Render standard pagination */}
                    {renderPagination()}
                  </GlassCard>
                )}

                {/* --- DOCTORS TAB CONTENT --- */}
                {activeTab === 'doctors' && (
                  <div className="space-y-6">
                    {/* Show an empty state graphic if no doctors are awaiting approval */}
                    {pendingDoctors.length === 0 ? (
                      <GlassCard className="text-center py-16 flex flex-col items-center">
                        <div className="w-16 h-16 bg-surface-hover rounded-full flex items-center justify-center mb-4">
                          <Check className="w-8 h-8 text-success" />
                        </div>
                        <h3 className="text-lg font-medium text-text-primary">All Caught Up</h3>
                        <p className="text-text-secondary mt-1 text-sm">No pending doctor registrations to review.</p>
                      </GlassCard>
                    ) : (
                      // Render pending doctors as a responsive grid of cards rather than a table, due to the amount of data
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {pendingDoctors.map(doctor => (
                          <GlassCard key={doctor.id} className="flex flex-col h-full !p-6 border border-border">
                            <div className="flex-grow">
                              <h3 className="text-lg font-semibold text-text-primary mb-1">{doctor.user_name}</h3>
                              <p className="text-sm text-text-tertiary mb-4">{doctor.user_email}</p>
                              
                              {/* Details container */}
                              <div className="space-y-2 mb-6 bg-surface-hover p-4 rounded-xl border border-border">
                                <div className="flex justify-between text-sm">
                                  <span className="text-text-secondary">Specialization</span>
                                  <span className="font-medium text-text-primary">{doctor.specialization}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-text-secondary">License</span>
                                  <span className="font-medium text-text-primary">{doctor.license_number}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-text-secondary">Experience</span>
                                  <span className="font-medium text-text-primary">{doctor.experience_years} yrs</span>
                                </div>
                                <div className="flex justify-between text-sm pt-2 border-t border-border mt-2">
                                  <span className="text-text-secondary">Applied</span>
                                  <span className="text-text-primary">{new Date(doctor.created_at).toLocaleDateString()}</span>
                                </div>
                              </div>
                            </div>
                            
                            {/* Action Buttons (Approve / Reject) */}
                            <div className="flex gap-3">
                              <button onClick={() => handleVerifyDoctor(doctor.id)} className="flex-1 py-2 flex items-center justify-center gap-2 bg-success/10 text-success hover:bg-success/20 border border-success/20 rounded-lg text-sm font-medium transition-colors">
                                <Check className="w-4 h-4" /> Verify
                              </button>
                              <button onClick={() => handleRejectDoctor(doctor.id)} className="flex-1 py-2 flex items-center justify-center gap-2 bg-error/10 text-error hover:bg-error/20 border border-error/20 rounded-lg text-sm font-medium transition-colors">
                                <X className="w-4 h-4" /> Reject
                              </button>
                            </div>
                          </GlassCard>
                        ))}
                      </div>
                    )}
                    {renderPagination()}
                  </div>
                )}

                {/* --- COMMUNITY MODERATION TAB CONTENT --- */}
                {activeTab === 'community' && (
                  <GlassCard className="!p-0 overflow-hidden border border-border">
                    <div className="p-6 border-b border-border bg-surface flex justify-between items-center">
                      <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-accent" />
                        Community Moderation
                      </h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-surface-hover">
                          <tr className="border-b border-border text-xs text-text-secondary uppercase tracking-wider">
                            <th className="p-4 font-medium">Title</th>
                            <th className="p-4 font-medium">Category</th>
                            <th className="p-4 font-medium">Content Preview</th>
                            <th className="p-4 font-medium">Created</th>
                            <th className="p-4 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-surface">
                          {communityPosts.map(post => (
                            <tr key={post.id} className="hover:bg-surface-hover transition-colors group">
                              <td className="p-4 text-sm font-medium text-text-primary">{post.title}</td>
                              <td className="p-4">
                                <span className="inline-block px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider bg-black/5 text-text-secondary border border-black/10 font-medium whitespace-nowrap">
                                  {post.category}
                                </span>
                              </td>
                              {/* Truncate long post content with an ellipsis to prevent table blowout */}
                              <td className="p-4 text-sm text-text-secondary max-w-xs truncate">{post.content}</td>
                              <td className="p-4 text-sm text-text-tertiary whitespace-nowrap">{new Date(post.created_at).toLocaleDateString()}</td>
                              <td className="p-4 text-right">
                                {/* Delete button */}
                                <button onClick={() => handleDeletePost(post.id)} className="p-2 text-text-tertiary hover:text-error hover:bg-error/10 rounded-lg transition-colors" title="Delete Post">
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {communityPosts.length === 0 && (
                        <div className="p-8 text-center text-text-secondary text-sm">No community posts found.</div>
                      )}
                    </div>
                    {renderPagination()}
                  </GlassCard>
                )}

                {/* --- DISEASES DB TAB CONTENT --- */}
                {activeTab === 'diseases' && (
                  <GlassCard className="!p-0 overflow-hidden border border-border">
                    <div className="p-6 border-b border-border bg-surface flex justify-between items-center">
                      <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                        <Database className="w-5 h-5 text-accent" />
                        Disease Database
                      </h2>
                      {/* Button to open the Modal in "Create Mode" */}
                      <button 
                        onClick={() => { setEditingDisease(null); setDiseaseForm({ name: '', description: '', symptoms: '', causes: '', risk_factors: '', prevention: '', treatment: '' }); setShowDiseaseModal(true); }}
                        className="flex items-center gap-2 px-4 py-2 bg-black text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
                      >
                        <Plus className="w-4 h-4" /> Add Entry
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-surface-hover">
                          <tr className="border-b border-border text-xs text-text-secondary uppercase tracking-wider">
                            <th className="p-4 font-medium">Name</th>
                            {/* Force specific column widths to prevent messy text wrapping */}
                            <th className="p-4 font-medium w-1/3">Description</th>
                            <th className="p-4 font-medium w-1/3">Symptoms</th>
                            <th className="p-4 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-surface">
                          {diseases.map(disease => (
                            <tr key={disease.id} className="hover:bg-surface-hover transition-colors">
                              <td className="p-4 text-sm font-semibold text-text-primary whitespace-nowrap">{disease.name}</td>
                              {/* Use line-clamp to restrict text to exactly two lines before truncating */}
                              <td className="p-4 text-sm text-text-secondary"><p className="line-clamp-2">{disease.description}</p></td>
                              <td className="p-4 text-sm text-text-tertiary"><p className="line-clamp-2">{disease.symptoms}</p></td>
                              <td className="p-4 text-right whitespace-nowrap">
                                {/* Button to open the Modal in "Edit Mode" */}
                                <button 
                                  onClick={() => { setEditingDisease(disease); setDiseaseForm(disease); setShowDiseaseModal(true); }} 
                                  className="p-2 text-text-tertiary hover:text-accent hover:bg-accent/10 rounded-lg transition-colors mr-1" title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button 
                                  onClick={() => handleDeleteDisease(disease.id)} 
                                  className="p-2 text-text-tertiary hover:text-error hover:bg-error/10 rounded-lg transition-colors" title="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {diseases.length === 0 && (
                        <div className="p-8 text-center text-text-secondary text-sm">No diseases in database.</div>
                      )}
                    </div>
                    {renderPagination()}
                  </GlassCard>
                )}

                {/* --- ANALYTICS TAB CONTENT --- */}
                {activeTab === 'analytics' && analytics && (
                  <div className="space-y-6">
                    {/* Top Row: 4 Metric Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <GlassCard className="!p-5 flex flex-col items-center justify-center text-center">
                        <p className="text-3xl font-semibold text-text-primary mb-1">{analytics.total_users}</p>
                        <p className="text-xs text-text-tertiary uppercase tracking-wider font-medium">Total Users</p>
                      </GlassCard>
                      <GlassCard className="!p-5 flex flex-col items-center justify-center text-center">
                        <p className="text-3xl font-semibold text-text-primary mb-1">{analytics.total_predictions}</p>
                        <p className="text-xs text-text-tertiary uppercase tracking-wider font-medium">Predictions</p>
                      </GlassCard>
                      <GlassCard className="!p-5 flex flex-col items-center justify-center text-center">
                        <p className="text-3xl font-semibold text-text-primary mb-1">{analytics.total_community_posts}</p>
                        <p className="text-xs text-text-tertiary uppercase tracking-wider font-medium">Posts</p>
                      </GlassCard>
                      <GlassCard className="!p-5 flex flex-col items-center justify-center text-center">
                        <p className="text-3xl font-semibold text-text-primary mb-1">{analytics.total_community_comments}</p>
                        <p className="text-xs text-text-tertiary uppercase tracking-wider font-medium">Comments</p>
                      </GlassCard>
                    </div>

                    {/* Bottom Row: 2 Detail Panels */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Panel 1: User Role Distribution list */}
                      <GlassCard className="!p-6">
                        <h3 className="text-sm font-medium text-text-secondary uppercase tracking-wider mb-6 flex items-center gap-2">
                          <Users className="w-4 h-4" /> User Distribution
                        </h3>
                        <div className="space-y-4">
                          {[
                            { label: 'Regular Users', value: analytics.user_statistics.regular_users },
                            { label: 'Doctors (Pending)', value: analytics.user_statistics.doctors },
                            { label: 'Verified Doctors', value: analytics.user_statistics.verified_doctors },
                            { label: 'Admins', value: analytics.user_statistics.admins },
                          ].map((stat, i) => (
                            <div key={i} className="flex justify-between items-center p-3 bg-surface hover:bg-surface-hover rounded-xl border border-border transition-colors">
                              <span className="text-sm font-medium text-text-secondary">{stat.label}</span>
                              <span className="text-base font-semibold text-text-primary">{stat.value}</span>
                            </div>
                          ))}
                        </div>
                      </GlassCard>

                      {/* Panel 2: Disease Scan Distribution Bar Chart */}
                      <GlassCard className="!p-6">
                        <h3 className="text-sm font-medium text-text-secondary uppercase tracking-wider mb-6 flex items-center gap-2">
                          <Activity className="w-4 h-4" /> Top Diseases Detected
                        </h3>
                        <div className="space-y-4">
                          {analytics.most_common_diseases.map((item, index) => {
                            // Dynamically calculate the maximum value to scale the progress bars correctly relative to each other
                            const maxCount = Math.max(...analytics.most_common_diseases.map(d => d.count));
                            const percentage = (item.count / maxCount) * 100;
                            return (
                              <div key={index} className="relative">
                                {/* Label and Value Row */}
                                <div className="flex justify-between text-sm mb-1 z-10 relative">
                                  <span className="font-medium text-text-secondary capitalize">{item.disease}</span>
                                  <span className="font-semibold text-text-primary">{item.count}</span>
                                </div>
                                {/* Background empty bar */}
                                <div className="w-full h-2 bg-surface-hover rounded-full overflow-hidden">
                                  {/* Animated filled bar */}
                                  <motion.div 
                                    initial={{ width: 0 }}
                                    // Animate the width to visually represent the percentage
                                    animate={{ width: `${percentage}%` }}
                                    transition={{ duration: 1, ease: "easeOut" }}
                                    className="h-full bg-accent rounded-full"
                                  />
                                </div>
                              </div>
                            );
                          })}
                          {/* Empty state for fresh databases */}
                          {analytics.most_common_diseases.length === 0 && (
                            <p className="text-center text-sm text-text-tertiary py-4">No prediction data available.</p>
                          )}
                        </div>
                      </GlassCard>
                    </div>
                  </div>
                )}

                {/* --- SYSTEM HEALTH TAB CONTENT --- */}
                {activeTab === 'health' && systemHealth && (
                  <div className="max-w-2xl mx-auto">
                    <GlassCard className="!p-8 text-center relative overflow-hidden">
                      {/* Decorative top gradient border */}
                      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-success to-transparent opacity-50"></div>
                      
                      {/* Main Status Icon (Green if OK, Orange if Warning/Error) */}
                      <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-6 border-4 ${systemHealth.status === 'operational' ? 'bg-success/10 text-success border-success/20' : 'bg-warning/10 text-warning border-warning/20'}`}>
                        <Activity className="w-8 h-8" />
                      </div>
                      <h2 className="text-2xl font-bold text-text-primary mb-2 uppercase tracking-wide">
                        {systemHealth.status}
                      </h2>
                      <p className="text-text-secondary mb-8">All core systems are functioning normally.</p>
                      
                      {/* Microservices Breakdown Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
                        {/* Map over the dictionary of services (Authentication, Predictions, etc) returned by FastAPI */}
                        {Object.entries(systemHealth.services).map(([service, status]) => (
                          <div key={service} className="p-4 bg-surface border border-border rounded-xl flex justify-between items-center">
                            <span className="font-medium text-sm text-text-secondary capitalize">{service}</span>
                            {/* Render a green/red dot based on the specific service's status */}
                            <span className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${status === 'operational' ? 'text-success' : 'text-error'}`}>
                              <span className={`w-2 h-2 rounded-full ${status === 'operational' ? 'bg-success' : 'bg-error'}`}></span>
                              {status}
                            </span>
                          </div>
                        ))}
                        {/* Render the PostgreSQL Database connection status separately as it spans full width */}
                        <div className="p-4 bg-surface border border-border rounded-xl flex justify-between items-center sm:col-span-2">
                          <span className="font-medium text-sm text-text-secondary">Database Connection</span>
                          <span className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${systemHealth.database === 'healthy' ? 'text-success' : 'text-error'}`}>
                            <span className={`w-2 h-2 rounded-full ${systemHealth.database === 'healthy' ? 'bg-success' : 'bg-error'}`}></span>
                            {systemHealth.database}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-text-tertiary mt-8">Last ping: {new Date(systemHealth.timestamp).toLocaleString()}</p>
                    </GlassCard>
                  </div>
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* --- MODAL: DISEASE CREATION & EDITING --- */}
      {/* Mounted at root level of Admin component to break out of parent flow */}
      <AnimatePresence>
        {showDiseaseModal && (
          // Darkened background overlay
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            {/* The Modal Window itself */}
            <motion.div 
              // Slide up and fade in
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              // Slide down and fade out
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              // max-h-[90vh] ensures the modal never grows taller than the screen, forcing inner scroll instead
              className="w-full max-w-2xl bg-surface border border-border rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="p-5 border-b border-border flex justify-between items-center bg-surface-hover">
                <h3 className="text-lg font-semibold text-text-primary">
                  {editingDisease ? 'Edit Disease Entry' : 'New Disease Entry'}
                </h3>
                {/* Close Button */}
                <button onClick={() => setShowDiseaseModal(false)} className="text-text-tertiary hover:text-text-primary transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              {/* Modal Body (Scrollable) */}
              <div className="p-6 overflow-y-auto custom-scrollbar flex-grow">
                <form id="disease-form" onSubmit={handleSaveDisease} className="space-y-4">
                  <InputField 
                    label="Disease Name"
                    required
                    value={diseaseForm.name}
                    onChange={e => setDiseaseForm({...diseaseForm, name: e.target.value})}
                    placeholder="e.g., Melanoma"
                  />
                  <TextAreaField 
                    label="Description"
                    required
                    value={diseaseForm.description}
                    onChange={e => setDiseaseForm({...diseaseForm, description: e.target.value})}
                    placeholder="General description..."
                  />
                  {/* Grid layout for smaller text areas */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <TextAreaField 
                      label="Symptoms"
                      value={diseaseForm.symptoms || ''}
                      onChange={e => setDiseaseForm({...diseaseForm, symptoms: e.target.value})}
                    />
                    <TextAreaField 
                      label="Causes"
                      value={diseaseForm.causes || ''}
                      onChange={e => setDiseaseForm({...diseaseForm, causes: e.target.value})}
                    />
                    <TextAreaField 
                      label="Risk Factors"
                      value={diseaseForm.risk_factors || ''}
                      onChange={e => setDiseaseForm({...diseaseForm, risk_factors: e.target.value})}
                    />
                    <TextAreaField 
                      label="Prevention"
                      value={diseaseForm.prevention || ''}
                      onChange={e => setDiseaseForm({...diseaseForm, prevention: e.target.value})}
                    />
                  </div>
                  <TextAreaField 
                    label="Treatment Protocol"
                    value={diseaseForm.treatment || ''}
                    onChange={e => setDiseaseForm({...diseaseForm, treatment: e.target.value})}
                  />
                </form>
              </div>
              
              {/* Modal Footer (Action Buttons) */}
              <div className="p-5 border-t border-border bg-surface flex justify-end gap-3">
                {/* Cancel Button */}
                <button type="button" onClick={() => setShowDiseaseModal(false)} className="px-5 py-2.5 text-sm font-medium text-text-secondary bg-surface border border-border hover:bg-surface-hover rounded-xl transition-colors">
                  Cancel
                </button>
                {/* Submit Button (tied to the form ID above) */}
                <button type="submit" form="disease-form" className="px-5 py-2.5 text-sm font-medium text-white bg-black hover:bg-gray-800 rounded-xl transition-colors shadow-md">
                  {editingDisease ? 'Save Changes' : 'Create Entry'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
