# Authentication, OAuth, and RBAC Explained

This project demonstrates a modern Node.js authentication flow using JWT, session-like cookies, email verification, Google OAuth, and role-based access control.

## 1) JWT workflow

JWT stands for JSON Web Token. It is a compact, signed token that carries trusted information between the server and client.

### How it works in this project

1. A user registers or logs in.
2. The server creates a signed JWT with claims such as:
   - user id
   - role
   - tokenVersion
3. The server sends the token to the client.
4. The client stores it in a cookie or passes it in the Authorization header.
5. Later, protected routes verify the token before allowing access.

### Access token

The app creates an access token for short-lived authorization:

- created in `src/lib/token.ts`
- signed using `JWT_ACCESS_SECRET`
- expiration: 30 minutes

This is used to check if the user is allowed to access a protected route.

### Refresh token

A refresh token is used to get a new access token without logging in again:

- longer lifetime: 7 days
- stored in an HTTP-only cookie
- used only by the backend to mint a new access token

This helps keep access tokens short-lived and improves security.

### Why tokenVersion matters

The app also keeps `tokenVersion` in the user model.

When a user resets password or invalidates sessions, the token version changes. Then any previously issued JWT becomes invalid because the server compares it with the current stored version.

This is a good security pattern for logout and credential rotation.

## 2) OAuth workflow (Google Sign-In)

OAuth is an authorization framework used to let users sign in with an external provider such as Google without creating a separate password for your app.

### Flow

1. User clicks "Google" login.
2. Server sends the user to Google with client ID and redirect URL.
3. Google asks for consent.
4. Google redirects back to your callback URL with a code.
5. Your backend exchanges the code for tokens.
6. Your app verifies the Google ID token.
7. Your app checks whether the email exists in your database.
8. If not, it creates a user automatically.
9. Your server issues app JWTs and logs the user in.

### Important parts in this app

- `googleAuthStartHandler` starts the Google login redirect.
- `googleAuthCallbackHandler` receives the code and verifies the user.
- `getGoogleClient()` configures the OAuth client.

### Security idea

The app verifies Google’s signed ID token before trusting the user’s email. This prevents fake or tampered login data.

## 3) Email verification workflow

After registration, the app does not allow login until the email is verified.

### Flow

1. User creates an account.
2. The server hashes the password and saves the user.
3. The server generates a verification JWT.
4. It sends a link to the user email.
5. User clicks the link.
6. The backend verifies the JWT and sets `isEmailVerified = true`.
7. User can log in normally.

This protects against fake signups and spam accounts.

## 4) RBAC (Role-Based Access Control)

RBAC means different users are allowed different permissions based on their role.

In this app, the roles are:

- `user`
- `admin`

### Role storage

The role is stored in the MongoDB user document:

- `src/models/user.model.ts`

### Middleware

The app uses middleware to protect routes:

- `requireAuth` checks whether a user is logged in
- `requireRole("admin")` checks whether the user has admin privileges

### Example

This route is admin-only:

- `src/routes/admin.routes.ts`

```ts
router.get("/users", requireAuth, requireRole("admin"), async (_req, res) => {
  // admin-only logic
});
```

### In the view layer

The app also conditionally renders navigation based on the current user role:

- `views/partials/navbar.ejs`

```ejs
<% if (user && user.role === 'admin') { %>
  <li><a href="/admin">Admin</a></li>
<% } %>
```

This means non-admin users do not see the admin navigation.

## 5) Why this structure is safe and practical

This app follows a common production pattern:

- hashed passwords using bcrypt
- short-lived JWT access tokens
- longer-lived refresh tokens in secure cookies
- email verification before login
- MFA support for stronger security
- role checks on protected routes
- OAuth for third-party login

## 6) Simple rebuild plan for tomorrow

If you want to recreate this project from scratch, here is the recommended order:

1. Initialize Node.js and TypeScript project.
2. Install dependencies: Express, Mongoose, JWT, Zod, bcrypt, nodemailer, Google auth library.
3. Create `.env` variables for MongoDB, JWT secret, Gmail/SMTP, and Google OAuth credentials.
4. Build the MongoDB user model.
5. Implement password hashing and validation.
6. Build JWT helpers for access and refresh tokens.
7. Implement register, login, email verification, and password reset routes.
8. Add auth middleware and role-based middleware.
9. Build EJS views for login, register, dashboard, and admin panel.
10. Add Google OAuth flow and route protection.
11. Test with a real MongoDB database and verify the full login lifecycle.

## 7) Key file references

- `src/controllers/auth/auth.controller.ts` — register/login/OAuth logic
- `src/lib/token.ts` — JWT creation and verification
- `src/middleware/requireAuth.ts` — auth guard
- `src/middleware/requireRole.ts` — RBAC guard
- `src/models/user.model.ts` — user schema and roles
- `src/routes/admin.routes.ts` — admin-only protected route
- `src/app.ts` — browser route and view rendering setup

This project is a solid base for learning how modern auth systems work in real-world Node.js applications.
