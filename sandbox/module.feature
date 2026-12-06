Feature: Auth
  The Auth module handles OTP registration, email verification, login, token refresh,
  logout, password recovery, profile, workspace name, password changes, and sessions.

  Scenario: Send OTP for a new registration
    Given no verified account exists for the email
    And the request includes a name, email, and password that pass registration validation
    When the client calls POST /api/auth/send-otp handled by sendOtp
    Then a pending user record is created or updated with the trimmed name, hashed password, OTP, expiry, and zero OTP attempts
    And an OTP email is sent to the email address

  Scenario: Reject send OTP when email is missing
    Given the request has no email
    When the client calls POST /api/auth/send-otp handled by sendOtp
    Then the response status is 400
    And the response body contains success false and message "Email is required"

  Scenario: Reject send OTP when new registration validation fails
    Given the request includes a name, email, and password that fail registration validation
    When the client calls POST /api/auth/send-otp handled by sendOtp
    Then the response status is 400
    And the response body contains success false and the validation error message

  Scenario: Reject send OTP when the email is already registered and verified
    Given a verified account exists for the email
    When the client calls POST /api/auth/send-otp handled by sendOtp
    Then the response status is 409
    And the response body contains success false and message "Email is already registered"

  Scenario: Resend OTP for an existing pending registration
    Given a pending unverified user exists for the email
    And the request has _resend set to true
    When the client calls POST /api/auth/send-otp handled by sendOtp
    Then the existing pending user's name and hashed password are reused
    And a new OTP and expiry are set for the pending user
    And the OTP attempts are reset to 0
    And an OTP email is sent to the email address

  Scenario: Reject resend OTP when no pending registration exists
    Given no pending unverified user exists for the email
    And the request has _resend set to true
    When the client calls POST /api/auth/send-otp handled by sendOtp
    Then the response status is 400
    And the response body contains success false and message "No pending registration found. Please register again."

  Scenario: Reject verify OTP when email or code is missing
    Given the request is missing email or OTP code
    When the client calls POST /api/auth/verify-otp handled by verifyOtp
    Then the response status is 400
    And the response body contains success false and message "Email and OTP code are required"

  Scenario: Reject verify OTP when no pending user or OTP exists
    Given no pending unverified user with an OTP exists for the email
    When the client calls POST /api/auth/verify-otp handled by verifyOtp
    Then the response status is 400
    And the response body contains success false and message "OTP expired or not found. Please request a new one."

  Scenario: Reject verify OTP when the OTP has expired
    Given a pending unverified user exists for the email with an expired OTP
    When the client calls POST /api/auth/verify-otp handled by verifyOtp
    Then the user's OTP fields are cleared and saved
    And the response status is 400
    And the response body contains success false and message "OTP has expired. Please request a new one."

  Scenario: Reject verify OTP when the maximum attempts are reached
    Given a pending unverified user exists for the email with 5 or more OTP attempts
    When the client calls POST /api/auth/verify-otp handled by verifyOtp
    Then the user's OTP fields are cleared and saved
    And the response status is 400
    And the response body contains success false and message "Too many incorrect attempts. Please request a new OTP."

  Scenario: Reject verify OTP when the submitted code is incorrect
    Given a pending unverified user exists for the email with a stored OTP
    And the submitted OTP code does not match the stored OTP
    When the client calls POST /api/auth/verify-otp handled by verifyOtp
    Then the user's OTP attempts increase by 1 and are saved
    And the response status is 400
    And the response body contains success false and a message starting with "Incorrect OTP." that reports the remaining attempts

  Scenario: Verify OTP successfully
    Given a pending unverified user exists for the email with a valid stored OTP
    And the submitted OTP code matches the stored OTP
    When the client calls POST /api/auth/verify-otp handled by verifyOtp
    Then the user is marked as verified
    And the user's OTP fields are cleared and saved
    And the response status is 201
    And the response body contains success true and message "Email verified successfully. You can now login."

  Scenario: Return internal server error during OTP verification
    Given an unexpected error occurs during OTP verification
    When the client calls POST /api/auth/verify-otp handled by verifyOtp
    Then the response status is 500
    And the response body contains success false and message "Internal server error during OTP verification"

  Scenario: Reject registration when input validation fails
    Given the registration request includes a name, email, or password that fails validation
    When the client calls POST /api/auth/register handled by register
    Then the response status is 400
    And the response body contains success false and the validation error message

  Scenario: Reject registration when the email already exists
    Given a user already exists with the email
    When the client calls POST /api/auth/register handled by register
    Then the response status is 409
    And the response body contains success false and message "Email is already registered"

  Scenario: Register successfully
    Given no user exists with the email
    And the registration input passes validation
    When the client calls POST /api/auth/register handled by register
    Then a user is created with the trimmed name, normalized email, and hashed password
    And an access token is generated
    And a refresh token is issued and set as a cookie
    And the response status is 201
    And the response body contains success true and message "Registration successful"
    And the response body contains accessToken and the public user

  Scenario: Return internal server error during registration
    Given an unexpected error occurs during registration
    When the client calls POST /api/auth/register handled by register
    Then the response status is 500
    And the response body contains success false and message "Internal server error during registration"
    And the response body contains detail with the error message

  Scenario: Reject login when input validation fails
    Given the login request is missing email or password or fails validation
    When the client calls POST /api/auth/login handled by login
    Then the response status is 400
    And the response body contains success false and the validation error message

  Scenario: Reject login when no matching verified or legacy user exists
    Given no verified user exists with the email and no legacy user exists without an isVerified field
    When the client calls POST /api/auth/login handled by login
    Then the response status is 401
    And the response body contains success false and message "Invalid email or password"

  Scenario: Reject login when the password is incorrect
    Given a verified user exists with the email
    And the provided password does not match the stored password
    When the client calls POST /api/auth/login handled by login
    Then the response status is 401
    And the response body contains success false and message "Invalid email or password"

  Scenario: Reject login for an unverified account
    Given a user exists with the email and isVerified set to false
    When the client calls POST /api/auth/login handled by login
    Then the response status is 401
    And the response body contains success false and message "Invalid email or password"

  Scenario: Login successfully for a verified or legacy user
    Given a user exists with the email and the password matches
    And the user has isVerified set to true or isVerified missing
    When the client calls POST /api/auth/login handled by login
    Then an access token is generated
    And a refresh token is issued and set as a cookie
    And rememberMe is passed to the refresh token issuing logic
    And the response status is 200
    And the response body contains success true and message "Login successful"
    And the response body contains accessToken and the public user

  Scenario: Return internal server error during login
    Given an unexpected error occurs during login
    When the client calls POST /api/auth/login handled by login
    Then the response status is 500
    And the response body contains success false and message "Internal server error during login"

  Scenario: Reject refresh when no refresh token cookie is present
    Given the request has no refresh token cookie
    When the client calls POST /api/auth/refresh handled by refresh
    Then the response status is 401
    And the response body contains success false and message "Refresh token is required"

  Scenario: Reject refresh when the refresh token JWT is invalid or expired
    Given the request has a refresh token cookie
    And the refresh token JWT is invalid or expired
    When the client calls POST /api/auth/refresh handled by refresh
    Then the refresh token cookie is cleared
    And the response status is 401
    And the response body contains success false and message "Invalid or expired refresh token"

  Scenario: Reject refresh when no matching active database token exists
    Given the refresh token JWT is valid
    And no matching non-revoked, non-expired refresh token exists in the database
    When the client calls POST /api/auth/refresh handled by refresh
    Then all refresh tokens for the user are revoked
    And the refresh token cookie is cleared
    And the response status is 401
    And the response body contains success false and message "Refresh token has been revoked"

  Scenario: Reject refresh when the user no longer exists
    Given the refresh token JWT is valid and matches an active database token
    And the user referenced by the refresh token no longer exists
    When the client calls POST /api/auth/refresh handled by refresh
    Then the refresh token cookie is cleared
    And the response status is 401
    And the response body contains success false and message "User no longer exists"

  Scenario: Refresh tokens successfully
    Given the refresh token JWT is valid and matches an active database token
    And the user referenced by the refresh token exists
    When the client calls POST /api/auth/refresh handled by refresh
    Then the consumed refresh token is marked as revoked
    And a new access token is generated
    And a new refresh token is issued and set as a cookie
    And the response status is 200
    And the response body contains success true and message "Access token refreshed"
    And the response body contains accessToken and the public user

  Scenario: Logout successfully with a valid refresh token
    Given the request has a valid refresh token cookie matching an active database token
    When the client calls POST /api/auth/logout handled by logout
    Then the matching refresh token is marked as revoked
    And the refresh token cookie is cleared
    And the response status is 200
    And the response body contains success true and message "Logout successful"

  Scenario: Logout successfully with an invalid or expired refresh token
    Given the request has an invalid or expired refresh token cookie
    When the client calls POST /api/auth/logout handled by logout
    Then the refresh token cookie is cleared
    And the response status is 200
    And the response body contains success true and message "Logout successful"

  Scenario: Logout successfully without a refresh token
    Given the request has no refresh token cookie
    When the client calls POST /api/auth/logout handled by logout
    Then the refresh token cookie is cleared
    And the response status is 200
    And the response body contains success true and message "Logout successful"

  Scenario: Return internal server error during logout
    Given an unexpected error occurs during logout
    When the client calls POST /api/auth/logout handled by logout
    Then the response status is 500
    And the response body contains success false and message "Internal server error during logout"

  Scenario: Reject forgot password when email is missing or invalid
    Given the forgot password request is missing a valid email
    When the client calls POST /api/auth/forgot-password handled by forgotPassword
    Then the response status is 400
    And the response body contains success false and message "A valid email is required"

  Scenario: Forgot password returns generic success for an unknown email
    Given no user exists with the email
    When the client calls POST /api/auth/forgot-password handled by forgotPassword
    Then no reset OTP is saved and no reset email is sent
    And the response status is 200
    And the response body contains success true and message "If this email is registered, a reset code has been sent."

  Scenario: Forgot password sends a reset code for a known email
    Given a user exists with the email
    When the client calls POST /api/auth/forgot-password handled by forgotPassword
    Then a generated OTP and expiry are saved on the user
    And the OTP attempts are reset to 0
    And an OTP email is sent with the reset subject and heading
    And the response status is 200
    And the response body contains success true and message "If this email is registered, a reset code has been sent."

  Scenario: Return internal server error when sending the forgot password email fails
    Given a user exists with the email
    And sending the reset OTP email throws an error
    When the client calls POST /api/auth/forgot-password handled by forgotPassword
    Then the response status is 500
    And the response body contains success false and message "Internal server error"

  Scenario: Reject reset password when required fields are missing
    Given the reset password request is missing email, code, or new password
    When the client calls POST /api/auth/reset-password handled by resetPassword
    Then the response status is 400
    And the response body contains success false and message "Email, OTP code, and new password are required"

  Scenario: Reject reset password when the new password is too short
    Given the reset password request includes a new password shorter than 6 characters
    When the client calls POST /api/auth/reset-password handled by resetPassword
    Then the response status is 400
    And the response body contains success false and message "New password must be at least 6 characters"

  Scenario: Reject reset password when no user or OTP exists
    Given no user exists with the email or the user has no OTP
    When the client calls POST /api/auth/reset-password handled by resetPassword
    Then the response status is 400
    And the response body contains success false and message "OTP expired or not found. Please request a new one."

  Scenario: Reject reset password when the OTP has expired
    Given a user exists with the email and an expired OTP
    When the client calls POST /api/auth/reset-password handled by resetPassword
    Then the user's OTP fields and attempts are cleared
    And the response status is 400
    And the response body contains success false and message "OTP has expired. Please request a new one."

  Scenario: Reject reset password when the maximum attempts are reached
    Given a user exists with the email and 5 or more OTP attempts
    When the client calls POST /api/auth/reset-password handled by resetPassword
    Then the user's OTP fields and attempts are cleared
    And the response status is 400
    And the response body contains success false and message "Too many incorrect attempts. Please request a new OTP."

  Scenario: Reject reset password when the submitted OTP is incorrect
    Given a user exists with the email and a stored OTP
    And the submitted OTP does not match the stored OTP
    When the client calls POST /api/auth/reset-password handled by resetPassword
    Then the user's OTP attempts increase by 1
    And the response status is 400
    And the response body contains success false and a message starting with "Incorrect OTP." that reports the remaining attempts

  Scenario: Reset password successfully
    Given a user exists with the email and a valid stored OTP
    And the submitted OTP matches the stored OTP
    And the new password is at least 6 characters
    When the client calls POST /api/auth/reset-password handled by resetPassword
    Then the new password is hashed and saved
    And the OTP and expiry are cleared
    And the reset password request completes successfully

  Scenario: Return the authenticated user profile
    Given the request is authenticated as a user
    When the client calls GET /api/auth/profile handled by profile
    Then the response status is 200
    And the response body contains success true and message "Profile fetched successfully"
    And the response body contains the authenticated user object

  Scenario: Reject workspace name shorter than 2 characters
    Given the request is authenticated as a user
    And the trimmed workspaceName is shorter than 2 characters
    When the client calls PUT /api/auth/workspace handled by saveWorkspaceName
    Then the response status is 400
    And the response body contains success false and message "Workspace name must be between 2 and 80 characters"

  Scenario: Reject workspace name longer than 80 characters
    Given the request is authenticated as a user
    And the trimmed workspaceName is longer than 80 characters
    When the client calls PUT /api/auth/workspace handled by saveWorkspaceName
    Then the response status is 400
    And the response body contains success false and message "Workspace name must be between 2 and 80 characters"

  Scenario: Reject workspace update when the user is not found
    Given the request is authenticated as a user
    And the authenticated user cannot be found
    When the client calls PUT /api/auth/workspace handled by saveWorkspaceName
    Then the response status is 404
    And the response body contains success false and message "User not found"

  Scenario: Save workspace name successfully
    Given the request is authenticated as a user
    And the trimmed workspaceName is between 2 and 80 characters
    When the client calls PUT /api/auth/workspace handled by saveWorkspaceName
    Then the user is updated with the workspaceName
    And the response status is 200
    And the response body contains success true and message "Workspace created successfully"
    And the response body contains the public user

  Scenario: Return internal server error while saving workspace name
    Given an unexpected error occurs while saving the workspace name
    When the client calls PUT /api/auth/workspace handled by saveWorkspaceName
    Then the response status is 500
    And the response body contains success false and message "Could not create your workspace"

  Scenario: Reject change password when required fields are missing
    Given the change password request is missing currentPassword or newPassword
    When the client calls PUT /api/auth/change-password handled by changePassword
    Then the response status is 400
    And the response body contains success false and message "Current password and new password are required"

  Scenario: Reject change password when the new password is too short
    Given the change password request includes a new password shorter than 6 characters
    When the client calls PUT /api/auth/change-password handled by changePassword
    Then the response status is 400
    And the response body contains success false and message "New password must be at least 6 characters long"

  Scenario: Reject change password when the new password matches the current password
    Given the current password and new password are the same
    When the client calls PUT /api/auth/change-password handled by changePassword
    Then the response status is 400
    And the response body contains success false and message "New password must be different from current password"

  Scenario: Reject change password when the authenticated user is not found
    Given the request is authenticated as a user
    And the authenticated user cannot be found
    When the client calls PUT /api/auth/change-password handled by changePassword
    Then the response status is 404
    And the response body contains success false and message "User not found"

  Scenario: Reject change password when the current password is incorrect
    Given the request is authenticated as a user
    And the current password does not match the stored password
    When the client calls PUT /api/auth/change-password handled by changePassword
    Then the response status is 401
    And the response body contains success false and message "Current password is incorrect"

  Scenario: Change password successfully
    Given the request is authenticated as a user
    And the current password matches the stored password
    And the new password is at least 6 characters and differs from the current password
    When the client calls PUT /api/auth/change-password handled by changePassword
    Then the new password is hashed and saved
    And all refresh tokens for the user are revoked
    And the refresh token cookie is cleared
    And the response status is 200
    And the response body contains success true and message "Password changed successfully. Please login again."

  Scenario: Return internal server error during password change
    Given an unexpected error occurs during password change
    When the client calls PUT /api/auth/change-password handled by changePassword
    Then the response status is 500
    And the response body contains success false and message "Internal server error"

  Scenario: List active sessions successfully
    Given the request is authenticated as a user
    And the user has non-revoked, non-expired refresh tokens
    When the client calls GET /api/auth/sessions handled by listSessions
    Then only non-revoked, non-expired sessions are returned
    And the sessions are sorted by createdAt descending
    And the response status is 200
    And the response body contains success true and sessions with id, userAgent, ipAddress, createdAt, and expiresAt

  Scenario: Return internal server error while listing sessions
    Given an unexpected error occurs while listing sessions
    When the client calls GET /api/auth/sessions handled by listSessions
    Then the response status is 500
    And the response body contains success false and message "Internal server error"

  Scenario: Revoke all sessions successfully
    Given the request is authenticated as a user
    When the client calls DELETE /api/auth/sessions handled by revokeAllSessions
    Then all refresh tokens for the user are revoked
    And the refresh token cookie is cleared
    And the response status is 200
    And the response body contains success true and message "All sessions revoked successfully"

  Scenario: Return internal server error while revoking all sessions
    Given an unexpected error occurs while revoking all sessions
    When the client calls DELETE /api/auth/sessions handled by revokeAllSessions
    Then the response status is 500
    And the response body contains success false and message "Internal server error"

  Scenario: Reject revoking a session that does not belong to the user
    Given the request is authenticated as a user
    And no session with the given ID belongs to the user
    When the client calls DELETE /api/auth/sessions/:id handled by revokeSession
    Then the response status is 404
    And the response body contains success false and message "Session not found"

  Scenario: Revoke one session successfully
    Given the request is authenticated as a user
    And a session with the given ID belongs to the user
    When the client calls DELETE /api/auth/sessions/:id handled by revokeSession
    Then the session token is marked as revoked and saved
    And the response status is 200
    And the response body contains success true and message "Session revoked successfully"

  Scenario: Return internal server error while revoking a session
    Given an unexpected error occurs while revoking the session
    When the client calls DELETE /api/auth/sessions/:id handled by revokeSession
    Then the response status is 500
    And the response body contains success false and message "Internal server error"