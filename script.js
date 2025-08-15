       const API_URL = 'http://localhost:3000';
        let currentUser = null;
        let editingPostId = null;

        // Display error to user
        function showError(message) {
            const errorElement = document.getElementById('generalError');
            errorElement.textContent = message;
            errorElement.style.display = 'block';
            setTimeout(() => { errorElement.style.display = 'none'; }, 5000);
        }

        // Authentication handling
        document.getElementById('authButton').addEventListener('click', async () => {
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            const isLogin = document.getElementById('authTitle').textContent === 'Login';

            try {
                if (isLogin) {
                    const response = await fetch(`${API_URL}/users?username=${username}&password=${password}`);
                    if (!response.ok) throw new Error(`Login failed: ${response.statusText}`);
                    const users = await response.json();
                    if (users.length > 0) {
                        currentUser = users[0];
                        toggleAuthState(true);
                        loadPosts();
                    } else {
                        document.getElementById('authError').style.display = 'block';
                    }
                } else {
                    const response = await fetch(`${API_URL}/users`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ username, password })
                    });
                    if (!response.ok) throw new Error(`Registration failed: ${response.statusText}`);
                    currentUser = await response.json();
                    toggleAuthState(true);
                    loadPosts();
                }
            } catch (error) {
                console.error('Auth error:', error.message);
                showError(`Authentication error: ${error.message}`);
            }
        });

        // Toggle between login and register
        document.getElementById('toggleAuth').addEventListener('click', () => {
            const isLogin = document.getElementById('authTitle').textContent === 'Login';
            document.getElementById('authTitle').textContent = isLogin ? 'Register' : 'Login';
            document.getElementById('authButton').textContent = isLogin ? 'Register' : 'Login';
            document.getElementById('toggleAuth').textContent = isLogin ? 'Switch to Login' : 'Switch to Register';
        });

        // Logout
        document.getElementById('logout').addEventListener('click', () => {
            currentUser = null;
            toggleAuthState(false);
        });

        // Toggle authentication state
        function toggleAuthState(isLoggedIn) {
            document.getElementById('authSection').style.display = isLoggedIn ? 'none' : 'block';
            document.getElementById('postSection').style.display = isLoggedIn ? 'block' : 'none';
            document.getElementById('authError').style.display = 'none';
            document.getElementById('generalError').style.display = 'none';
            if (!isLoggedIn) {
                document.getElementById('postsList').innerHTML = '';
            }
        }

        // Submit post
        document.getElementById('submitPost').addEventListener('click', async () => {
            const title = document.getElementById('postTitle').value.trim();
            const content = document.getElementById('postContent').value.trim();

            if (title && content) {
                try {
                    const postData = {
                        title,
                        content,
                        userId: currentUser.id,
                        createdAt: new Date().toISOString()
                    };

                    const url = editingPostId ? `${API_URL}/posts/${editingPostId}` : `${API_URL}/posts`;
                    const method = editingPostId ? 'PUT' : 'POST';

                    const response = await fetch(url, {
                        method,
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(postData)
                    });
                    if (!response.ok) throw new Error(`Failed to ${method === 'PUT' ? 'update' : 'create'} post: ${response.statusText}`);

                    document.getElementById('postTitle').value = '';
                    document.getElementById('postContent').value = '';
                    editingPostId = null;
                    document.getElementById('submitPost').textContent = 'Submit Post';
                    loadPosts();
                } catch (error) {
                    console.error('Post error:', error.message);
                    showError(`Post error: ${error.message}`);
                }
            } else {
                showError('Title and content are required.');
            }
        });

        // Load posts and comments
        async function loadPosts() {
            try {
                const postsResponse = await fetch(`${API_URL}/posts?_sort=createdAt&_order=desc`);
                if (!postsResponse.ok) throw new Error(`Failed to fetch posts: ${postsResponse.statusText}`);
                const posts = await postsResponse.json();
                const postsList = document.getElementById('postsList');
                postsList.innerHTML = '';

                for (const post of posts) {
                    let user;
                    try {
                        const userResponse = await fetch(`${API_URL}/users/${post.userId}`);
                        if (!userResponse.ok) throw new Error(`Failed to fetch user ${post.userId}: ${userResponse.statusText}`);
                        user = await userResponse.json();
                    } catch (error) {
                        console.warn(`User fetch error for post ${post.id}:`, error.message);
                        user = { username: 'Unknown' };
                    }

                    let comments;
                    try {
                        const commentsResponse = await fetch(`${API_URL}/comments?postId=${post.id}`);
                        if (!commentsResponse.ok) throw new Error(`Failed to fetch comments for post ${post.id}: ${commentsResponse.statusText}`);
                        comments = await commentsResponse.json();
                    } catch (error) {
                        console.warn(`Comments fetch error for post ${post.id}:`, error.message);
                        comments = [];
                    }

                    const postDiv = document.createElement('div');
                    postDiv.className = 'post';
                    postDiv.dataset.postId = post.id; // Store post ID for event delegation
                    postDiv.innerHTML = `
                        <h3>${post.title}</h3>
                        <p>${post.content}</p>
                        <p><small>Posted by ${user.username} on ${new Date(post.createdAt).toLocaleString()}</small></p>
                        ${currentUser && currentUser.id === post.userId ? `
                            <button class="edit-post" data-id="${post.id}" data-title="${encodeURIComponent(post.title)}" data-content="${encodeURIComponent(post.content)}">Edit</button>
                            <button class="delete-post" data-id="${post.id}">Delete</button>
                        ` : ''}
                        <div class="comment-section">
                            <h4>Comments</h4>
                            ${comments.map(comment => `
                                <div class="comment">
                                    <p>${comment.content}</p>
                                    <p><small>By ${comment.username} on ${new Date(comment.createdAt).toLocaleString()}</small></p>
                                </div>
                            `).join('')}
                            ${currentUser ? `
                                <textarea class="comment-input" data-post-id="${post.id}" placeholder="Add a comment"></textarea>
                                <button class="add-comment" data-post-id="${post.id}">Comment</button>
                            ` : ''}
                        </div>
                    `;
                    postsList.appendChild(postDiv);
                }
            } catch (error) {
                console.error('Load posts error:', error.message);
                showError(`Failed to load posts: ${error.message}. Please check if the server is running.`);
            }
        }

        // Event delegation for edit, delete, and comment buttons
        document.getElementById('postsList').addEventListener('click', async (event) => {
            const target = event.target;

            // Edit post
            if (target.classList.contains('edit-post')) {
                const id = target.dataset.id;
                const title = decodeURIComponent(target.dataset.title);
                const content = decodeURIComponent(target.dataset.content);
                editingPostId = id;
                document.getElementById('postTitle').value = title;
                document.getElementById('postContent').value = content;
                document.getElementById('submitPost').textContent = 'Update Post';
            }

            // Delete post
            if (target.classList.contains('delete-post')) {
                const id = target.dataset.id;
                try {
                    const response = await fetch(`${API_URL}/posts/${id}`, { method: 'DELETE' });
                    if (!response.ok) throw new Error(`Failed to delete post: ${response.statusText}`);
                    loadPosts();
                } catch (error) {
                    console.error('Delete post error:', error.message);
                    showError(`Delete post error: ${error.message}`);
                }
            }

            // Add comment
            if (target.classList.contains('add-comment')) {
                const postId = target.dataset.postId;
                const textarea = target.previousElementSibling;
                const content = textarea.value.trim();
                if (content) {
                    try {
                        const response = await fetch(`${API_URL}/comments`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                postId: parseInt(postId),
                                content,
                                username: currentUser.username,
                                createdAt: new Date().toISOString()
                            })
                        });
                        if (!response.ok) throw new Error(`Failed to add comment: ${response.statusText}`);
                        textarea.value = '';
                        loadPosts();
                    } catch (error) {
                        console.error('Comment error:', error.message);
                        showError(`Comment error: ${error.message}`);
                    }
                } else {
                    showError('Comment cannot be empty.');
                }
            }
        });