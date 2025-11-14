import React, { useState } from 'react';
import { DashboardLayout } from './DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { 
  LayoutDashboard,
  Home,
  Users,
  BookOpen,
  Settings,
  Heart,
  MessageCircle,
  Share2,
  MoreHorizontal,
  ImageIcon,
  Send,
  Trash2
} from 'lucide-react';
import { User } from '../lib/types';
import { toast } from 'sonner@2.0.3';
import { usePosts, useComments } from '../hooks/useFirestoreData';
import { addPost, addComment, toggleLike, deletePost, deleteComment, getUserLike } from '../lib/firestore';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Settings as SettingsComponent } from './Settings';
import { Resources as ResourcesComponent } from './Resources';
import { Community as CommunityComponent } from './Community';
import { AdminDashboard } from './dashboards/AdminDashboard';
import { TeacherDashboard } from './dashboards/TeacherDashboard';
import { StudentDashboard } from './dashboards/StudentDashboard';
import { ParentDashboard } from './dashboards/ParentDashboard';
import { DeanDashboard } from './dashboards/DeanDashboard';
import { RegistrarDashboard } from './dashboards/RegistrarDashboard';

interface MainFeedProps {
  user: User;
  onLogout: () => void;
}

export function MainFeed({ user, onLogout }: MainFeedProps) {
  const [activeTab, setActiveTab] = useState('feed');
  const [postContent, setPostContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { posts, loading, error, refetch } = usePosts();

  // Debug logging
  React.useEffect(() => {
    console.log('🎓 MainFeed mounted. User:', user.name, '| Role:', user.role);
    console.log('📊 Posts state - Loading:', loading, '| Count:', posts.length, '| Error:', error);
  }, [loading, posts.length, error, user.name, user.role]);

  const sidebarItems = [
    { label: 'Feed', icon: <Home className="h-4 w-4" />, active: activeTab === 'feed', onClick: () => setActiveTab('feed') },
    { label: 'My Dashboard', icon: <LayoutDashboard className="h-4 w-4" />, active: activeTab === 'dashboard', onClick: () => setActiveTab('dashboard') },
    { label: 'Community', icon: <Users className="h-4 w-4" />, active: activeTab === 'community', onClick: () => setActiveTab('community') },
    { label: 'Resources', icon: <BookOpen className="h-4 w-4" />, active: activeTab === 'resources', onClick: () => setActiveTab('resources') },
    { label: 'Settings', icon: <Settings className="h-4 w-4" />, active: activeTab === 'settings', onClick: () => setActiveTab('settings') }
  ];

  const handleCreatePost = async () => {
    if (!postContent.trim()) {
      toast.error('Please write something to post');
      return;
    }

    setIsSubmitting(true);
    try {
      await addPost({
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        userAvatar: user.avatar,
        content: postContent,
      });
      
      setPostContent('');
      toast.success('Post created successfully!');
      await refetch();
    } catch (error) {
      toast.error('Failed to create post');
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deletePost(postId);
      toast.success('Post deleted successfully');
      await refetch();
    } catch (error) {
      toast.error('Failed to delete post');
      console.error(error);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-500';
      case 'teacher': return 'bg-blue-500';
      case 'student': return 'bg-green-500';
      case 'parent': return 'bg-purple-500';
      case 'registrar': return 'bg-orange-500';
      default: return 'bg-gray-500';
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatTimeAgo = (date: Date) => {
    const seconds = Math.floor((new Date().getTime() - new Date(date).getTime()) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(date).toLocaleDateString();
  };

  return (
    <DashboardLayout user={user} onLogout={onLogout} sidebarItems={sidebarItems}>
      {activeTab === 'feed' && (
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header */}
          <div>
            <h1 className="text-primary">🎓 SchoolConnect Community</h1>
            <p className="text-muted-foreground">Share updates, announcements, and connect with the JUSTin NABUNTURAN UNIVERSITY community</p>
          </div>

          {/* Create Post Card */}
          <Card className="rounded-2xl shadow-md">
            <CardContent className="p-6">
              <div className="flex space-x-4">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={user.avatar} />
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    {getInitials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-4">
                  <Textarea
                    placeholder="What's on your mind?"
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    className="min-h-[100px] rounded-xl resize-none"
                  />
                  <div className="flex items-center justify-between">
                    <Button variant="ghost" size="sm" className="rounded-xl" disabled>
                      <ImageIcon className="h-4 w-4 mr-2" />
                      Photo
                    </Button>
                    <Button 
                      onClick={handleCreatePost}
                      disabled={isSubmitting || !postContent.trim()}
                      className="rounded-xl"
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {isSubmitting ? 'Posting...' : 'Post'}
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Posts Feed */}
          {loading && (
            <Card className="rounded-2xl shadow-md">
              <CardContent className="flex flex-col items-center justify-center h-32 space-y-2">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <p className="text-muted-foreground text-sm">Loading posts...</p>
              </CardContent>
            </Card>
          )}

          {!loading && error && (
            <Card className="rounded-2xl shadow-md border-red-200">
              <CardContent className="flex flex-col items-center justify-center h-32 space-y-3">
                <p className="text-red-600">⚠️ {error}</p>
                <Button 
                  onClick={() => refetch()} 
                  variant="outline"
                  className="rounded-xl"
                >
                  Try Again
                </Button>
              </CardContent>
            </Card>
          )}

          {!loading && !error && posts.length === 0 && (
            <Card className="rounded-2xl shadow-md">
              <CardContent className="flex items-center justify-center h-32">
                <p className="text-muted-foreground">No posts yet. Be the first to share something!</p>
              </CardContent>
            </Card>
          )}

          <div className="space-y-6">
            {!loading && posts.map((post) => (
              <PostCard 
                key={post.id}
                post={post}
                currentUser={user}
                onDelete={handleDeletePost}
                getRoleBadgeColor={getRoleBadgeColor}
                getInitials={getInitials}
                formatTimeAgo={formatTimeAgo}
              />
            ))}
          </div>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <>
          {user.role === 'admin' && <AdminDashboard user={user} onLogout={onLogout} />}
          {user.role === 'teacher' && <TeacherDashboard user={user} onLogout={onLogout} />}
          {user.role === 'student' && <StudentDashboard user={user} onLogout={onLogout} />}
          {user.role === 'parent' && <ParentDashboard user={user} onLogout={onLogout} />}
          {user.role === 'dean' && <DeanDashboard user={user} onLogout={onLogout} />}
          {user.role === 'registrar' && <RegistrarDashboard user={user} onLogout={onLogout} />}
          {user.role === 'businessOffice' && (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Business Office Dashboard - Coming Soon</p>
              <p className="text-sm text-muted-foreground mt-2">Use the navigation tabs to access features</p>
            </div>
          )}
        </>
      )}

      {activeTab === 'community' && (
        <CommunityComponent user={user} />
      )}

      {activeTab === 'settings' && (
        <SettingsComponent user={user} />
      )}

      {activeTab === 'resources' && (
        <ResourcesComponent user={user} />
      )}
    </DashboardLayout>
  );
}

// Separate PostCard component for better organization
function PostCard({ 
  post, 
  currentUser, 
  onDelete,
  getRoleBadgeColor,
  getInitials,
  formatTimeAgo
}: any) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likeCount || 0);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const { comments, loading: commentsLoading, refetch: refetchComments } = useComments(showComments ? post.id : '');

  // Sync like count when post data changes
  React.useEffect(() => {
    setLikeCount(post.likeCount || 0);
  }, [post.likeCount]);

  // Check if current user has liked this post
  React.useEffect(() => {
    const checkLike = async () => {
      const like = await getUserLike(post.id, currentUser.id);
      setIsLiked(!!like);
    };
    checkLike();
  }, [post.id, currentUser.id]);

  const handleLike = async () => {
    try {
      const liked = await toggleLike(post.id, currentUser.id);
      setIsLiked(liked);
      setLikeCount(prev => liked ? prev + 1 : prev - 1);
    } catch (error) {
      toast.error('Failed to update like');
      console.error(error);
    }
  };

  const handleComment = async () => {
    if (!commentText.trim()) return;

    setIsSubmittingComment(true);
    try {
      await addComment({
        postId: post.id,
        userId: currentUser.id,
        userName: currentUser.name,
        userRole: currentUser.role,
        userAvatar: currentUser.avatar,
        content: commentText,
      });
      
      setCommentText('');
      toast.success('Comment added!');
      await refetchComments();
    } catch (error) {
      toast.error('Failed to add comment');
      console.error(error);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteComment(commentId, post.id);
      toast.success('Comment deleted');
      await refetchComments();
    } catch (error) {
      toast.error('Failed to delete comment');
      console.error(error);
    }
  };

  return (
    <Card className="rounded-2xl shadow-md">
      <CardContent className="p-6">
        {/* Post Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={post.userAvatar} />
              <AvatarFallback className="bg-primary text-primary-foreground">
                {getInitials(post.userName)}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="flex items-center space-x-2">
                <p className="font-medium">{post.userName}</p>
                <Badge 
                  variant="secondary" 
                  className={`${getRoleBadgeColor(post.userRole)} text-white text-xs`}
                >
                  {post.userRole}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{formatTimeAgo(post.createdAt)}</p>
            </div>
          </div>
          
          {post.userId === currentUser.id && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl">
                <DropdownMenuItem 
                  className="text-red-600 rounded-lg cursor-pointer"
                  onClick={() => onDelete(post.id)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Post
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Post Content */}
        <p className="mb-4 whitespace-pre-wrap">{post.content}</p>

        <Separator className="my-4" />

        {/* Post Actions */}
        <div className="flex items-center space-x-6 mb-4">
          <Button 
            variant="ghost" 
            size="sm" 
            className="rounded-xl"
            onClick={handleLike}
          >
            <Heart className={`h-4 w-4 mr-2 ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
            {likeCount > 0 ? likeCount : ''} {likeCount === 1 ? 'Like' : 'Likes'}
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className="rounded-xl"
            onClick={() => setShowComments(!showComments)}
          >
            <MessageCircle className="h-4 w-4 mr-2" />
            {post.commentCount > 0 ? post.commentCount : ''} {post.commentCount === 1 ? 'Comment' : 'Comments'}
          </Button>
          <Button variant="ghost" size="sm" className="rounded-xl" disabled>
            <Share2 className="h-4 w-4 mr-2" />
            Share
          </Button>
        </div>

        {/* Comments Section */}
        {showComments && (
          <div className="space-y-4 mt-4 pt-4 border-t">
            {/* Add Comment */}
            <div className="flex space-x-3">
              <Avatar className="h-8 w-8">
                <AvatarImage src={currentUser.avatar} />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {getInitials(currentUser.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 flex space-x-2">
                <Textarea
                  placeholder="Write a comment..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="min-h-[60px] rounded-xl resize-none"
                />
                <Button 
                  size="sm" 
                  className="rounded-xl"
                  onClick={handleComment}
                  disabled={isSubmittingComment || !commentText.trim()}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Comments List */}
            {commentsLoading && (
              <p className="text-sm text-muted-foreground text-center">Loading comments...</p>
            )}
            
            {!commentsLoading && comments.length === 0 && (
              <p className="text-sm text-muted-foreground text-center">No comments yet. Be the first to comment!</p>
            )}

            {!commentsLoading && comments.map((comment: any) => (
              <div key={comment.id} className="flex space-x-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={comment.userAvatar} />
                  <AvatarFallback className="bg-muted text-xs">
                    {getInitials(comment.userName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="bg-muted rounded-xl p-3">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center space-x-2">
                        <p className="text-sm font-medium">{comment.userName}</p>
                        <Badge 
                          variant="secondary" 
                          className={`${getRoleBadgeColor(comment.userRole)} text-white text-[10px] px-1.5 py-0`}
                        >
                          {comment.userRole}
                        </Badge>
                      </div>
                      {comment.userId === currentUser.id && (
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-6 w-6 p-0 rounded-full"
                          onClick={() => handleDeleteComment(comment.id)}
                        >
                          <Trash2 className="h-3 w-3 text-red-500" />
                        </Button>
                      )}
                    </div>
                    <p className="text-sm">{comment.content}</p>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 ml-3">
                    {formatTimeAgo(comment.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
