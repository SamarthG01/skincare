# Import core API routing components and error management from FastAPI
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session from SQLAlchemy to manage database interactions
from sqlalchemy.orm import Session
# Import typing hints for dynamic JSON structures
from typing import Dict, Any
# Import the dependency responsible for yielding and closing database connections
from backend.database.db import get_db
# Import the ORM models mapping to the physical forum tables
from backend.models.models import User, CommunityPost, CommunityComment, PostLike
# Import authentication dependencies to secure endpoints (including an optional one for public reading)
from backend.routes.auth import get_current_user, get_current_user_optional
# Import strict Pydantic schemas for request validation and response serialization
from backend.database.schemas import CommunityPostCreate, CommunityPostResponse, CommunityCommentCreate, CommunityCommentResponse
# Import datetime for timestamping edits
from datetime import datetime

# Initialize a new APIRouter specific to the public forum functionality
router = APIRouter(prefix="/community", tags=["community_platform"])

# Define a POST endpoint allowing users to publish a new forum thread
@router.post("/posts", response_model=CommunityPostResponse, status_code=201)
def create_post(
    # The incoming data validated against the CommunityPostCreate schema
    post: CommunityPostCreate,
    # Auth injection ensuring only logged-in users can post
    current_user: User = Depends(get_current_user),
    # DB injection
    db: Session = Depends(get_db)
):
    """Create a new community post."""
    # Strict role check: Guests (unverified accounts) cannot pollute the database with spam
    if current_user.role.value == "guest":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Guests cannot create posts. Please register to participate."
        )
    
    # Define the strictly enforced list of allowed forum categories
    valid_categories = [
        "Disease Discussions",
        "Treatment Experiences", 
        "Product Reviews",
        "Environmental Concerns",
        "Awareness Campaigns"
    ]
    
    # Reject the post if the client attempts to inject a custom category not in the whitelist
    if post.category not in valid_categories:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid category. Valid categories: {', '.join(valid_categories)}"
        )
    
    # Instantiate the new ORM object mapping to the CommunityPost table
    db_post = CommunityPost(
        # Link the post to the author
        user_id=current_user.id,
        title=post.title,
        content=post.content,
        category=post.category
    )
    # Add to the active transaction
    db.add(db_post)
    # Commit the transaction to save it to disk permanently
    db.commit()
    # Refresh to retrieve the auto-incremented primary key ID
    db.refresh(db_post)
    # Return the newly created object as a dict to ensure Pydantic serialization succeeds
    return {
        "id": db_post.id,
        "user_id": db_post.user_id,
        "author_name": current_user.name if current_user.name else (current_user.email.split("@")[0] if current_user.email else "Anonymous"),
        "title": db_post.title,
        "content": db_post.content,
        "category": db_post.category,
        "likes": db_post.likes,
        "liked_by_user": False,
        "created_at": db_post.created_at,
        "updated_at": db_post.updated_at
    }

# Define a GET endpoint returning a paginated list of forum threads
@router.get("/posts", response_model=list[CommunityPostResponse])
def get_posts(
    # Optional query parameter to filter by category
    category: str = None,
    # Pagination offset
    skip: int = 0,
    # Pagination limit
    limit: int = 20,
    # DB injection
    db: Session = Depends(get_db),
    # Inject an OPTIONAL auth dependency, allowing guests to read the forum without logging in
    current_user: User = Depends(get_current_user_optional)
):
    """Get community posts with optional category filter."""
    # Build the base query
    query = db.query(CommunityPost)
    
    # Apply the WHERE clause if the client provided a category filter
    if category:
        query = query.filter(CommunityPost.category == category)
    
    # Execute the query, ordering by newest first, applying pagination constraints
    posts = query.order_by(CommunityPost.created_at.desc()).offset(skip).limit(limit).all()
    
    # Initialize an array to hold the mapped results
    result = []
    # Loop through the fetched posts
    for p in posts:
        # Initialize a flag tracking whether the requesting user has "liked" this specific post
        liked = False
        # If the requesting user is actually logged in...
        if current_user:
            # Query the junction table to see if a like record exists linking this user and this post
            liked = db.query(PostLike).filter(PostLike.post_id == p.id, PostLike.user_id == current_user.id).first() is not None
        
        # Query the user table to fetch the author's name
        author = db.query(User).filter(User.id == p.user_id).first()
        if author:
            author_name = author.name if author.name else (author.email.split("@")[0] if author.email else "Anonymous")
        else:
            author_name = "Deleted User"
        
        # We must return a dict or object that perfectly matches CommunityPostResponse schema
        post_dict = {
            "id": p.id,
            "user_id": p.user_id,
            "author_name": author_name,
            "title": p.title,
            "content": p.content,
            "category": p.category,
            "likes": p.likes,
            # Pass the dynamically calculated 'liked' boolean so the UI knows whether to highlight the heart icon
            "liked_by_user": liked,
            "created_at": p.created_at,
            "updated_at": p.updated_at
        }
        # Append the dictionary to the array
        result.append(post_dict)
        
    # Return the full array
    return result

# Define a GET endpoint returning a single specific thread along with all its nested replies
@router.get("/posts/{post_id}", response_model=Dict[str, Any])
def get_post_with_comments(
    # The target thread ID
    post_id: int,
    # DB injection
    db: Session = Depends(get_db)
):
    """Get a specific post with all its comments."""
    # Fetch the parent thread
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    # Fetch all child replies linked to this thread via foreign key, ordering chronologically
    comments = db.query(CommunityComment).filter(CommunityComment.post_id == post_id).order_by(CommunityComment.created_at.desc()).all()
    
    # Fetch the author's profile data to display their name next to the thread title
    post_user = db.query(User).filter(User.id == post.user_id).first()
    
    # Safely build comments list
    comments_list = []
    for comment in comments:
        c_author = db.query(User).filter(User.id == comment.user_id).first()
        c_name = c_author.name if c_author and c_author.name else (c_author.email.split("@")[0] if c_author and c_author.email else "Deleted User")
        comments_list.append({
            "id": comment.id,
            "content": comment.content,
            "user_id": comment.user_id,
            "is_verified_doctor_response": comment.is_verified_doctor_response,
            "likes": comment.likes,
            "created_at": comment.created_at,
            "author": {
                "id": c_author.id if c_author else comment.user_id,
                "name": c_name,
                "is_verified_doctor": c_author.is_verified_doctor if c_author else False
            }
        })

    # Return a massive, heavily structured JSON dictionary combining the post, its author, all comments, and their respective authors
    return {
        "post": {
            "id": post.id,
            "title": post.title,
            "content": post.content,
            "category": post.category,
            "likes": post.likes,
            "created_at": post.created_at,
            # Embed the author object
            "author": {
                "id": post_user.id if post_user else post.user_id,
                "name": post_user.name if post_user and post_user.name else (post_user.email.split("@")[0] if post_user and post_user.email else "Deleted User"),
                # Pass the doctor flag so the UI can render a "Verified Doctor" badge next to their name
                "is_verified_doctor": post_user.is_verified_doctor if post_user else False
            }
        },
        "comments": comments_list
    }

# Define a POST endpoint allowing users to reply to an existing thread
@router.post("/posts/{post_id}/comments", response_model=CommunityCommentResponse, status_code=201)
def add_comment(
    # The parent thread ID
    post_id: int,
    # The incoming reply payload
    comment: CommunityCommentCreate,
    # Auth injection
    current_user: User = Depends(get_current_user),
    # DB injection
    db: Session = Depends(get_db)
):
    """Add a comment to a post."""
    # Block guests from replying to prevent spam
    if current_user.role.value == "guest":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Guests cannot comment. Please register to participate."
        )
    
    # Verify the parent thread still actually exists before attaching a comment to it
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    # Instantiate the new comment object
    db_comment = CommunityComment(
        post_id=post_id,
        user_id=current_user.id,
        content=comment.content,
        # Permanently stamp the comment with the author's verified status at the time of posting
        is_verified_doctor_response=current_user.is_verified_doctor
    )
    # Add to transaction
    db.add(db_comment)
    # Commit
    db.commit()
    # Refresh to fetch ID
    db.refresh(db_comment)
    # Return to client
    return db_comment

# Define a PUT endpoint allowing users to edit their published threads
@router.put("/posts/{post_id}", response_model=CommunityPostResponse)
def update_post(
    post_id: int,
    post_update: CommunityPostCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a post (only by author or admin)."""
    # Fetch target
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    # Security check: Ensure the requesting user is either the original author or a system administrator
    if post.user_id != current_user.id and current_user.role.value != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own posts"
        )
    
    # Apply mutations to the ORM object in memory
    post.title = post_update.title
    post.content = post_update.content
    post.category = post_update.category
    # Stamp the "last edited" timestamp
    post.updated_at = datetime.now()
    
    # Commit the mutations to the database permanently
    db.commit()
    # Refresh the object
    db.refresh(post)
    # Fetch author name dynamically
    author = db.query(User).filter(User.id == post.user_id).first()
    if author:
        author_name = author.name if author.name else (author.email.split("@")[0] if author.email else "Anonymous")
    else:
        author_name = "Deleted User"
    
    # Check if liked by current user
    liked = db.query(PostLike).filter(PostLike.post_id == post.id, PostLike.user_id == current_user.id).first() is not None
    
    # Return updated post as a dict
    return {
        "id": post.id,
        "user_id": post.user_id,
        "author_name": author_name,
        "title": post.title,
        "content": post.content,
        "category": post.category,
        "likes": post.likes,
        "liked_by_user": liked,
        "created_at": post.created_at,
        "updated_at": post.updated_at
    }

# Define a DELETE endpoint allowing users to delete their threads
@router.delete("/posts/{post_id}", status_code=204)
def delete_post(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a post (only by author or admin)."""
    # Fetch target
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    # Security check: Ensure the requesting user is either the original author or a system administrator
    if post.user_id != current_user.id and current_user.role.value != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own posts"
        )
    
    # Manually delete child records to avoid Foreign Key constraint errors (preventing orphaned rows)
    db.query(CommunityComment).filter(CommunityComment.post_id == post_id).delete()
    db.query(PostLike).filter(PostLike.post_id == post_id).delete()
    
    # Delete the parent thread
    db.delete(post)
    # Commit transaction
    db.commit()

# Define a POST endpoint acting as a toggle switch for "liking" and "unliking" threads
@router.post("/posts/{post_id}/like", response_model=Dict[str, Any])
def like_post(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Toggle like on a post."""
    # Verify the thread exists
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    # Check the junction table to see if this user has already liked this specific post
    existing_like = db.query(PostLike).filter(PostLike.post_id == post_id, PostLike.user_id == current_user.id).first()
    
    # If the record already exists, this request is interpreted as an "Unlike" action
    if existing_like:
        # Unlike
        # Delete the junction record
        db.delete(existing_like)
        # Decrement the aggregate counter cached on the post object
        post.likes -= 1
        # Track state for the UI response
        liked_by_user = False
    # If the record doesn't exist, this request is interpreted as a "Like" action
    else:
        # Like
        # Create a new junction record mapping the user to the post
        new_like = PostLike(post_id=post_id, user_id=current_user.id)
        # Add to session
        db.add(new_like)
        # Increment the aggregate counter
        post.likes += 1
        # Track state
        liked_by_user = True
        
    # Commit changes
    db.commit()
    # Refresh to pull the new counter value
    db.refresh(post)
    # Return the new counter value and boolean state so the React UI can update instantly
    return {"likes": post.likes, "liked_by_user": liked_by_user}

# Define a POST endpoint for liking comments (simplified: no unlike toggle logic implemented here)
@router.post("/comments/{comment_id}/like", response_model=Dict[str, Any])
def like_comment(
    comment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Like a comment."""
    # Verify comment exists
    comment = db.query(CommunityComment).filter(CommunityComment.id == comment_id).first()
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found"
        )
    
    # Blindly increment the counter (does not prevent duplicate likes per user in this implementation)
    comment.likes += 1
    # Commit
    db.commit()
    # Refresh
    db.refresh(comment)
    # Return new count
    return {"likes": comment.likes}
