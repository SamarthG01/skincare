// Import React and standard hooks
import React, { useState, useEffect } from 'react';
// Import Axios for interacting with the backend community endpoints
import axios from 'axios';
// Import Framer Motion for smooth tab transitions and modal animations
import { motion, AnimatePresence } from 'framer-motion';
// Import Lucide icons
import { Users, BadgeCheck, ThumbsUp, MessageCircle, Share2, Plus, X, Send } from 'lucide-react';
// Import reusable custom components
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';
import TextAreaField from '../components/TextAreaField';

// ------------------------------------------------------------------------------------------------
// Main Component: Community
// ------------------------------------------------------------------------------------------------
export default function Community() {
  // State to track the currently selected category filter (defaults to showing everything)
  const [activeFilter, setActiveFilter] = useState('All');
  // State to hold the array of fetched posts
  const [posts, setPosts] = useState([]);
  // Global loading state while fetching posts
  const [loading, setLoading] = useState(true);
  // State to hold error messages if the API request fails
  const [error, setError] = useState('');
  
  // --- Create Post States ---
  // Controls the visibility of the "New Post" modal overlay
  const [showNewPostModal, setShowNewPostModal] = useState(false);
  // Holds the data for the new post being written
  const [newPost, setNewPost] = useState({ title: '', content: '', category: 'Disease Discussions' });
  
  // --- Comments States ---
  // Tracks which specific post ID currently has its comments section expanded
  const [expandedPostId, setExpandedPostId] = useState(null);
  // A dictionary mapping post IDs to arrays of their comments (e.g., { "123": [{comment1}, {comment2}] })
  // This caching approach prevents re-fetching comments if a user toggles the same post repeatedly
  const [postComments, setPostComments] = useState({});
  // Holds the text of the new comment being written
  const [newComment, setNewComment] = useState('');
  // Loading state for the comment submission button
  const [commentLoading, setCommentLoading] = useState(false);

  // Define the available categories
  const filters = ['All', 'Disease Discussions', 'Treatment Experiences', 'Product Reviews', 'Environmental Concerns', 'Awareness Campaigns'];

  // Effect hook: Fetch posts whenever the active filter changes
  useEffect(() => {
    fetchPosts();
  }, [activeFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Function to fetch posts from the backend
  const fetchPosts = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      // Set the auth header if the user is logged in (allows the backend to flag posts they've already liked)
      // Note: The community page is accessible to guests, so the token is optional here
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      
      // Construct the URL dynamically based on the active filter
      const url = activeFilter === 'All' ? '/api/community/posts' : `/api/community/posts?category=${encodeURIComponent(activeFilter)}`;
      const res = await axios.get(url, { headers });
      
      setPosts(res.data);
      setError('');
    } catch (err) {
      setError('Failed to load community posts');
    } finally {
      setLoading(false);
    }
  };

  // Function to fetch comments for a specific post
  const fetchComments = async (postId) => {
    try {
      const res = await axios.get(`/api/community/posts/${postId}`);
      // Update the dictionary state, preserving existing comments for other posts
      setPostComments(prev => ({ ...prev, [postId]: res.data.comments }));
    } catch (err) {
      console.error('Failed to load comments');
    }
  };

  // Function to handle clicking the "Discussion" button on a post
  const toggleComments = (postId) => {
    // If clicking the currently expanded post, close it
    if (expandedPostId === postId) {
      setExpandedPostId(null);
    } else {
      // Otherwise, open the clicked post and fetch its comments
      setExpandedPostId(postId);
      fetchComments(postId);
    }
  };

  // Function to submit a new top-level post
  const handleCreatePost = async (e) => {
    e.preventDefault();
    try {
      // Require authentication to post
      const token = localStorage.getItem('token');
      if (!token) {
        alert("Please log in to create a post.");
        return;
      }
      
      await axios.post('/api/community/posts', newPost, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // On success: close modal, reset form state, and refresh the feed
      setShowNewPostModal(false);
      setNewPost({ title: '', content: '', category: 'Disease Discussions' });
      fetchPosts();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create post');
    }
  };

  // Function to toggle a "Like/Helpful" on a post
  const handleLikePost = async (postId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return alert("Please log in to like posts.");
      
      // The backend handles the toggle logic (if already liked, it unlikes)
      const res = await axios.post(`/api/community/posts/${postId}/like`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // Update local state to reflect the new like count and user's specific like status without reloading the whole feed
      setPosts(posts.map(p => p.id === postId ? { ...p, likes: res.data.likes, liked_by_user: res.data.liked_by_user } : p));
    } catch (err) {
      console.error(err);
    }
  };

  // Function to submit a comment on a specific post
  const handleCreateComment = async (postId) => {
    if (!newComment.trim()) return;
    
    try {
      setCommentLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return alert("Please log in to comment.");
      
      await axios.post(`/api/community/posts/${postId}/comments`, { content: newComment }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // Clear input and refresh only the comments for this specific post
      setNewComment('');
      fetchComments(postId);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to add comment');
    } finally {
      setCommentLoading(false);
    }
  };

  // Define Framer Motion variants for staggered feed loading animations
  const containerVariants = {
    hidden: { opacity: 0 },
    // staggerChildren tells framer to delay the animation of each child element by 0.1s sequentially
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { type: "tween", duration: 0.3 } }
  };

  // Helper function to format raw timestamps into friendly relative strings (e.g. "2 hours ago")
  const timeAgo = (dateString) => {
    const seconds = Math.floor((new Date() - new Date(dateString)) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " years ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " months ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " days ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " hours ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " mins ago";
    return Math.floor(seconds) + " seconds ago";
  };

  return (
    // Main layout wrapper
    <div className="min-h-screen bg-transparent flex flex-col font-sans p-4 sm:p-8 relative">
      {/* Restrict width to max-w-3xl for readability (similar to Twitter/Reddit feeds) */}
      <div className="max-w-3xl mx-auto w-full relative z-10">
        
        {/* Page Header Section */}
        <div className="mb-8 mt-4 text-center animate-fade-in-up flex flex-col items-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-surface border border-border text-accent mb-4 shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <h1 className="text-3xl md:text-4xl font-semibold text-text-primary tracking-tight mb-3">DermaConnect</h1>
          <p className="text-base text-text-secondary max-w-2xl mx-auto mb-6">
            Anonymously share clinical progress, request routine help, and receive verified medical insights.
          </p>
          {/* New Post Button */}
          <button 
            onClick={() => setShowNewPostModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-black text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors shadow-md"
          >
            <Plus className="w-4 h-4" /> New Post
          </button>
        </div>

        {/* Filter Navigation Bar */}
        <div className="flex flex-wrap gap-2 justify-center mb-8 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          {filters.map(filter => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              // Dynamic styling based on whether the filter is active
              className={`px-4 py-2 rounded-xl text-xs font-medium transition-all border ${
                activeFilter === filter 
                  ? 'bg-accent/10 text-accent border-accent/20' 
                  : 'bg-surface text-text-secondary border-border hover:bg-surface-hover hover:text-text-primary'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>

        {/* Dynamic Feed Area */}
        {loading ? (
          // Loading Spinner
          <div className="flex justify-center items-center py-20">
            <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : error ? (
          // Error Message
          <div className="text-center p-8 text-error bg-error/10 rounded-xl border border-error/20 text-sm font-medium">
            {error}
          </div>
        ) : posts.length === 0 ? (
          // Empty State
          <div className="text-center p-12 text-text-secondary bg-surface rounded-xl border border-border text-sm">
            No posts found in this category. Be the first to start a discussion!
          </div>
        ) : (
          // Render Feed
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-6"
          >
            {/* AnimatePresence allows items to animate smoothly when they are removed from the list (e.g. changing filters) */}
            <AnimatePresence mode="popLayout">
              {posts.map(post => (
                // Individual Post Container
                <motion.div 
                  key={post.id}
                  layout // Allows smooth resorting
                  variants={itemVariants}
                  initial="hidden"
                  animate="show"
                  exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.2 } }}
                >
                  <GlassCard className="!p-0 border border-border overflow-hidden">
                    
                    {/* Post Header (Author info and Category Tag) */}
                    <div className="p-5 pb-3 flex items-start justify-between bg-surface-hover/50">
                      <div className="flex items-center gap-3">
                        {/* Auto-generated avatar based on author name */}
                        <div className="w-10 h-10 rounded-full bg-surface shadow-sm flex items-center justify-center font-semibold text-text-secondary border border-border">
                          {post.author_name ? post.author_name.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-text-primary">{post.author_name || `User ${post.user_id}`}</p>
                          <p className="text-xs text-text-tertiary">{timeAgo(post.created_at)}</p>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-md bg-black/5 text-text-secondary text-[10px] font-medium uppercase tracking-wider border border-black/10">
                        {post.category}
                      </span>
                    </div>

                    {/* Post Text Content */}
                    <div className="px-5 pb-4 pt-2 bg-surface">
                      <h3 className="text-base font-semibold text-text-primary mb-2">{post.title}</h3>
                      <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-wrap">{post.content}</p>
                    </div>

                    {/* Post Actions Bar (Like, Comment, Share) */}
                    <div className="p-3 bg-surface border-t border-border flex items-center justify-between">
                      {/* Like Button */}
                      <button 
                        onClick={() => handleLikePost(post.id)} 
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          post.liked_by_user 
                            ? 'text-accent bg-accent/10 hover:bg-accent/20' // Highlight green if you liked it
                            : 'text-text-secondary hover:text-accent hover:bg-accent/10'
                        }`}
                      >
                        <ThumbsUp className={`w-4 h-4 ${post.liked_by_user ? 'fill-accent' : ''}`} /> {post.likes || 0} Helpful
                      </button>
                      
                      <div className="flex gap-1">
                        {/* Comment Toggle Button */}
                        <button onClick={() => toggleComments(post.id)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${expandedPostId === post.id ? 'text-accent bg-accent/10' : 'text-text-secondary hover:text-text-primary hover:bg-black/5'}`}>
                          <MessageCircle className="w-4 h-4" /> Discussion
                        </button>
                        {/* Share Button (Currently a visual placeholder) */}
                        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-black/5 transition-colors text-xs font-medium">
                          <Share2 className="w-4 h-4" /> Share
                        </button>
                      </div>
                    </div>

                    {/* Expanding Comments Section */}
                    <AnimatePresence>
                      {expandedPostId === post.id && (
                        <motion.div 
                          // Animate the height opening up smoothly
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="bg-surface-hover border-t border-border overflow-hidden"
                        >
                          <div className="p-5 space-y-4">
                            {/* Nested Loading State while fetching comments for this specific post */}
                            {postComments[post.id] === undefined ? (
                              <div className="flex justify-center p-4">
                                <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
                              </div>
                            ) : postComments[post.id]?.length === 0 ? (
                              <p className="text-center text-xs text-text-tertiary my-2">No comments yet.</p>
                            ) : (
                              // Render individual comments
                              postComments[post.id]?.map(comment => (
                                <div key={comment.id} className="flex gap-3">
                                  {/* Comment Avatar: Style differently if it's a verified doctor */}
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-medium text-xs flex-shrink-0 ${comment.is_verified_doctor_response ? 'bg-accent/10 text-accent border border-accent/20' : 'bg-surface shadow-sm text-text-tertiary border border-border'}`}>
                                    {comment.author.name.charAt(0)}
                                  </div>
                                  {/* Comment Bubble */}
                                  <div className={`flex-1 shadow-sm p-3 rounded-xl rounded-tl-sm border ${comment.is_verified_doctor_response ? 'bg-accent/5 border-accent/20' : 'bg-surface border-border'}`}>
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="font-semibold text-sm text-text-primary">{comment.author.name}</span>
                                      {/* Render a checkmark badge if the author is a verified doctor */}
                                      {comment.is_verified_doctor_response && <BadgeCheck className="w-4 h-4 text-accent" title="Verified Doctor" />}
                                      <span className="text-[10px] text-text-tertiary ml-auto">{timeAgo(comment.created_at)}</span>
                                    </div>
                                    <p className="text-text-secondary text-xs leading-relaxed">{comment.content}</p>
                                  </div>
                                </div>
                              ))
                            )}
                            
                            {/* Input field to add a new comment */}
                            <div className="flex gap-2 mt-4 pt-4 border-t border-border">
                              <input 
                                type="text"
                                value={newComment}
                                onChange={e => setNewComment(e.target.value)}
                                placeholder="Add to the discussion..."
                                className="flex-1 bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                                onKeyDown={e => { if(e.key === 'Enter') handleCreateComment(post.id) }}
                              />
                              <button 
                                onClick={() => handleCreateComment(post.id)}
                                disabled={commentLoading || !newComment.trim()}
                                className="p-2 bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 transition-colors"
                              >
                                {commentLoading ? <div className="w-5 h-5 border-2 border-white/50 border-t-white rounded-full animate-spin"></div> : <Send className="w-5 h-5" />}
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </GlassCard>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* --- MODAL: CREATE NEW POST --- */}
      <AnimatePresence>
        {showNewPostModal && (
          // Darkened background overlay
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              // Slide up and fade in
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-lg bg-surface border border-border rounded-2xl shadow-xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-5 border-b border-border flex justify-between items-center bg-surface-hover">
                <h3 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-accent" /> Create Post
                </h3>
                <button onClick={() => setShowNewPostModal(false)} className="text-text-tertiary hover:text-text-primary transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              {/* Modal Body */}
              <div className="p-6">
                <form id="post-form" onSubmit={handleCreatePost} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1.5">Category</label>
                    <select 
                      value={newPost.category}
                      onChange={e => setNewPost({...newPost, category: e.target.value})}
                      className="w-full p-2.5 bg-surface border border-border rounded-xl focus:border-accent focus:ring-1 focus:ring-accent text-sm transition-colors text-text-primary shadow-sm"
                    >
                      {/* Populate select options dynamically from the filters array (excluding 'All') */}
                      {filters.filter(f => f !== 'All').map(f => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  <InputField
                    label="Title"
                    required
                    type="text"
                    value={newPost.title}
                    onChange={e => setNewPost({...newPost, title: e.target.value})}
                    placeholder="Briefly describe your topic"
                  />
                  <TextAreaField
                    label="Content"
                    required
                    value={newPost.content}
                    onChange={e => setNewPost({...newPost, content: e.target.value})}
                    placeholder="Share your experience, ask a question, or provide advice..."
                    className="min-h-[120px]"
                  />
                </form>
              </div>
              
              {/* Modal Footer (Action Buttons) */}
              <div className="p-5 border-t border-border bg-surface flex justify-end gap-3">
                <button type="button" onClick={() => setShowNewPostModal(false)} className="px-5 py-2.5 text-sm font-medium text-text-secondary bg-surface border border-border hover:bg-surface-hover rounded-xl transition-colors">
                  Cancel
                </button>
                {/* Submit button tied to the form via the 'form' attribute */}
                <button type="submit" form="post-form" className="px-5 py-2.5 text-sm font-medium text-white bg-black hover:bg-gray-800 rounded-xl transition-colors shadow-md flex items-center gap-2">
                  <Send className="w-4 h-4" /> Post
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
