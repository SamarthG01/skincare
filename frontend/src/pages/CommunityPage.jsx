// Import React and standard hooks
import React, { useState, useEffect } from 'react';
// Import Axios for interacting with the backend API
import axios from 'axios';
// Import traditional CSS stylesheet (Note: this component appears to pre-date the Tailwind migration used in Community.jsx)
import './Community.css';
// Import reusable form components
import InputField from '../components/InputField';
import TextAreaField from '../components/TextAreaField';

// Define the CommunityPage component (an alternative or legacy version of the Community.jsx page)
const CommunityPage = () => {
  // State for storing the list of posts fetched from the server
  const [posts, setPosts] = useState([]);
  // State for the currently selected category filter
  const [category, setCategory] = useState('');
  // State for holding the data of a new post being drafted
  const [newPost, setNewPost] = useState({ title: '', content: '', category: 'Disease Discussions' });
  // State to hold a specific post object when the user clicks "View Discussion"
  const [selectedPost, setSelectedPost] = useState(null);
  // State to hold the comments for the currently selected post
  const [comments, setComments] = useState([]);
  // State for holding the text of a new comment being drafted
  const [newComment, setNewComment] = useState('');
  // Loading state for UI feedback during API calls
  const [loading, setLoading] = useState(false);
  // Error state for displaying failed API call messages
  const [error, setError] = useState('');
  // Boolean flag to toggle the visibility of the new post form
  const [showNewPostForm, setShowNewPostForm] = useState(false);
  // Retrieve the JWT auth token from local storage
  const token = localStorage.getItem('token');

  // Hardcoded list of valid categories for posts
  const categories = [
    'Disease Discussions',
    'Treatment Experiences',
    'Product Reviews',
    'Environmental Concerns',
    'Awareness Campaigns'
  ];

  // Effect hook: Refetch posts from the server whenever the category state changes
  useEffect(() => {
    fetchPosts();
  }, [category]); // eslint-disable-line react-hooks/exhaustive-deps

  // Function to fetch the main feed of posts
  const fetchPosts = async () => {
    try {
      setLoading(true);
      // Dynamically build the URL depending on whether a category filter is active
      const url = category 
        ? `/community/posts?category=${encodeURIComponent(category)}&limit=50`
        : `/community/posts?limit=50`;
      
      // Execute GET request, passing the auth token
      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Update state with fetched data
      setPosts(response.data);
      setError(''); // Clear any previous errors
    } catch (err) {
      setError('Failed to load posts');
      console.error(err);
    } finally {
      // Ensure loading state is turned off regardless of success or failure
      setLoading(false);
    }
  };

  // Function to fetch a single specific post along with its associated comments
  const fetchPostWithComments = async (postId) => {
    try {
      const response = await axios.get(`/community/posts/${postId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Update state to switch the UI from "Feed View" to "Detail View"
      setSelectedPost(response.data.post);
      setComments(response.data.comments);
    } catch (err) {
      console.error('Failed to fetch post:', err);
    }
  };

  // Function to handle the submission of a new post
  const handleCreatePost = async (e) => {
    // Prevent default form reload
    e.preventDefault();
    
    // Basic frontend validation to ensure fields aren't just empty spaces
    if (!newPost.title.trim() || !newPost.content.trim()) {
      setError('Please fill in all fields');
      return;
    }

    try {
      setLoading(true);
      // Execute POST request to create the post
      await axios.post('/community/posts', newPost, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // On success, reset the form state
      setNewPost({ title: '', content: '', category: 'Disease Discussions' });
      // Hide the form
      setShowNewPostForm(false);
      // Refetch the feed to show the newly created post
      fetchPosts();
      setError('');
    } catch (err) {
      // Show backend validation error or generic failure message
      setError(err.response?.data?.detail || 'Failed to create post');
    } finally {
      setLoading(false);
    }
  };

  // Function to handle adding a comment to the currently selected post
  const handleAddComment = async (e) => {
    // Prevent default form reload
    e.preventDefault();
    
    // Do nothing if comment is empty
    if (!newComment.trim()) {
      return;
    }

    try {
      // Execute POST request to create the comment, attaching it to the selectedPost ID
      await axios.post(`/community/posts/${selectedPost.id}/comments`, {
        content: newComment
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Clear the input field
      setNewComment('');
      // Refetch the specific post to pull down the newly added comment
      fetchPostWithComments(selectedPost.id);
    } catch (err) {
      console.error('Failed to add comment:', err);
    }
  };

  // Function to toggle a like on a specific post
  const handleLikePost = async (postId) => {
    try {
      // Hit the specific like toggle endpoint
      await axios.post(`/community/posts/${postId}/like`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Refresh the feed
      fetchPosts();
      // If we are currently viewing the detail view of the post we just liked, refresh that too
      if (selectedPost && selectedPost.id === postId) {
        fetchPostWithComments(postId);
      }
    } catch (err) {
      console.error('Failed to like post:', err);
    }
  };

  // Function to toggle a like on a specific comment
  const handleLikeComment = async (commentId) => {
    try {
      // Hit the specific comment like toggle endpoint
      await axios.post(`/community/comments/${commentId}/like`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Refresh the currently viewed post to pull the updated comment like counts
      if (selectedPost) {
        fetchPostWithComments(selectedPost.id);
      }
    } catch (err) {
      console.error('Failed to like comment:', err);
    }
  };

  return (
    // Main container using custom CSS classes (defined in Community.css)
    <div className="community-page">
      {/* Page Header */}
      <header className="community-header">
        <h1>🤝 Community Platform</h1>
        <p>Share experiences, ask questions, and connect with others</p>
      </header>

      <div className="community-container">
        {/* Sidebar - Used for Category Navigation */}
        <aside className="community-sidebar">
          <h3>Categories</h3>
          {/* Button to clear the filter and show all posts */}
          <button
            className={`category-btn ${!category ? 'active' : ''}`}
            onClick={() => setCategory('')}
          >
            All Posts
          </button>
          {/* Map over the categories array to generate filter buttons */}
          {categories.map(cat => (
            <button
              key={cat}
              className={`category-btn ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </aside>

        {/* Main Content Area */}
        <main className="community-main">
          {/* Conditional rendering: Are we looking at the feed (!selectedPost) or a specific post? */}
          {!selectedPost ? (
            // FEED VIEW
            <>
              {/* Create Post Section */}
              <section className="create-post-section">
                {/* Toggle Button for the form */}
                <button 
                  className="btn-new-post"
                  onClick={() => setShowNewPostForm(!showNewPostForm)}
                >
                  + Create New Post
                </button>

                {/* The actual creation form (conditionally rendered) */}
                {showNewPostForm && (
                  <form onSubmit={handleCreatePost} className="new-post-form">
                    <div className="form-group">
                      <InputField
                        label="Post Title"
                        type="text"
                        value={newPost.title}
                        onChange={(e) => setNewPost({...newPost, title: e.target.value})}
                        placeholder="What's on your mind?"
                        className="form-input"
                      />
                    </div>

                    <div className="form-group">
                      <label>Category</label>
                      <select
                        value={newPost.category}
                        onChange={(e) => setNewPost({...newPost, category: e.target.value})}
                        className="form-input"
                      >
                        {categories.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <TextAreaField
                        label="Content"
                        value={newPost.content}
                        onChange={(e) => setNewPost({...newPost, content: e.target.value})}
                        placeholder="Share your thoughts, experiences, or questions..."
                        className="form-textarea"
                        rows={5}
                      />
                    </div>

                    <div className="form-actions">
                      <button type="submit" className="btn btn-primary" disabled={loading}>
                        {loading ? 'Posting...' : 'Post'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setShowNewPostForm(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </section>

              {/* Display error messages if fetch fails */}
              {error && <div className="error-message">{error}</div>}

              {/* Posts Feed List */}
              <section className="posts-section">
                <h2>{category ? `${category}` : 'All Posts'}</h2>
                
                {loading && posts.length === 0 ? (
                  // Loading state
                  <div className="loading">Loading posts...</div>
                ) : posts.length > 0 ? (
                  // Map over posts and render preview cards
                  <div className="posts-list">
                    {posts.map(post => (
                      <div key={post.id} className="post-card">
                        <h3>{post.title}</h3>
                        <p className="post-category">{post.category}</p>
                        {/* Truncate the content for the preview card */}
                        <p className="post-content">{post.content.substring(0, 150)}...</p>
                        <div className="post-footer">
                          <span className="post-author">By {post.author_name || `User ${post.user_id}`}</span>
                          <span className="post-likes">❤️ {post.likes} likes</span>
                          <span className="post-date">{new Date(post.created_at).toLocaleDateString()}</span>
                        </div>
                        {/* Button to enter Detail View */}
                        <button
                          className="btn-read-more"
                          onClick={() => fetchPostWithComments(post.id)}
                        >
                          View Discussion →
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  // Empty State
                  <p className="no-posts">No posts in this category yet</p>
                )}
              </section>
            </>
          ) : (
            // DETAIL VIEW (Viewing a single post and its comments)
            <>
              <div className="post-detail">
                {/* Back button to clear selectedPost and return to Feed View */}
                <button className="btn-back" onClick={() => setSelectedPost(null)}>
                  ← Back to Posts
                </button>

                {/* Post Header Data */}
                <div className="post-detail-header">
                  <h2>{selectedPost.title}</h2>
                  <span className="post-category">{selectedPost.category}</span>
                </div>

                {/* Post Meta Data (Author, Date, Badges) */}
                <div className="post-detail-meta">
                  <span>By {selectedPost.author.name}</span>
                  {selectedPost.author.is_verified_doctor && (
                    <span className="verified-doctor">✓ Verified Doctor</span>
                  )}
                  <span>{new Date(selectedPost.created_at).toLocaleDateString()}</span>
                </div>

                {/* Full Post Content */}
                <div className="post-detail-content">
                  {selectedPost.content}
                </div>

                {/* Like Button */}
                <div className="post-actions">
                  <button
                    className="btn-like"
                    onClick={() => handleLikePost(selectedPost.id)}
                  >
                    ❤️ Like ({selectedPost.likes})
                  </button>
                </div>

                {/* Comments Section */}
                <div className="comments-section">
                  <h3>Comments ({comments.length})</h3>

                  {/* Add New Comment Form */}
                  <form onSubmit={handleAddComment} className="add-comment-form">
                    <TextAreaField
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Share your thoughts..."
                      className="form-textarea mb-4"
                      rows={3}
                    />
                    <button type="submit" className="btn btn-primary" disabled={!newComment.trim()}>
                      Post Comment
                    </button>
                  </form>

                  {/* Render the list of comments */}
                  <div className="comments-list">
                    {comments.length > 0 ? (
                      comments.map(comment => (
                        <div key={comment.id} className="comment-card">
                          <div className="comment-header">
                            <strong>{comment.author.name}</strong>
                            {/* Special badge for doctors */}
                            {comment.is_verified_doctor_response && (
                              <span className="verified-doctor">✓ Verified Doctor</span>
                            )}
                            <span className="comment-date">
                              {new Date(comment.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="comment-content">{comment.content}</p>
                          <button
                            className="btn-like-comment"
                            onClick={() => handleLikeComment(comment.id)}
                          >
                            ❤️ {comment.likes}
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="no-comments">No comments yet. Be the first to share!</p>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default CommunityPage;
