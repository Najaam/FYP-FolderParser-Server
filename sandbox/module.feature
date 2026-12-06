Feature: Auth

  The Auth module exposes account registration, OTP verification, login, token refresh, logout, password recovery, password change and session management endpoints under /api/auth.

  Scenario: Sending an OTP without an email address
    Given a client calls POST /api/auth/send-otp
    When the request body does not contain an email
    Then the response status is 400
    And the response contains success false
    And the response message is "Email is required"

  Scenario: Sending an OTP for a new registration with invalid details
    Given a client calls POST /api/auth/send-otp without the resend flag
    When the name, email or password fails the registration input validation
    Then the response status is 400
    And the response contains success false
    And the response message is the validation error returned by the registration input validation

  Scenario: Sending an OTP when the email is already registered and verified
    Given a client calls POST /api/auth/send-otp without the resend flag
    When the request details pass input validation
    And a verified user already exists with that email
    Then the response status is 409
    And the response contains success false
    And the response message is "Email is already registered"

  Scenario: Sending an OTP for a brand new registration
    Given a client calls POST /api/auth/send-otp without the resend flag
    When the request details pass input validation
    And no verified user exists with that email
    Then the email is normalized to lowercase and trimmed
    And the password is hashed before storage
    And a pending unverified user record is created or updated for that email
    And a new OTP code is stored with an expiry time and 0 attempts
    And the OTP email is sent to that email address

  Scenario: Resending an OTP when no pending registration exists
    Given a client calls POST /api/auth/send-otp with the resend flag set to true
    When no unverified pending user exists for the normalized email
    Then the response status is 400
    And the response contains success false
    And the response message is "No pending registration found. Please register again."

  Scenario: Resending an OTP for an existing pending registration
    Given a client calls POST /api/auth/send-otp with the resend flag set to true
    When an unverified pending user exists for the normalized email
    Then the previously stored pending name and pending hashed password are reused
    And a new OTP code is generated with a new expiry time
    And the stored OTP attempts are reset to 0
    And the OTP email is sent to that email address

  Scenario: Verifying an OTP without the required fields
    Given a client calls POST /api/auth/verify-otp
    When the request body is missing the email or the OTP code
    Then the response status is 400
    And the response contains success false
    And the response message is "Email and OTP code are required"

  Scenario: Verifying an OTP when no OTP record exists
    Given a client calls POST /api/auth/verify-otp
    When no unverified user with a stored OTP exists for the normalized email
    Then the response status is 400
    And the response contains success false
    And the response message is "OTP expired or not found. Please request a new one."

  Scenario: Verifying an expired OTP
    Given a client calls POST /api/auth/verify-otp
    When the stored OTP expiry time is before the current time
    Then the stored OTP is cleared and saved
    And the response status is 400
    And the response contains success false
    And the response message is "OTP has expired. Please request a new one."

  Scenario: Verifying an OTP after too many failed attempts
    Given a client calls POST /api/auth/verify-otp
    When the stored OTP attempts are 5 or more
    Then the stored OTP is cleared and saved
    And the response status is 400
    And the response contains success false
    And the response message is "Too many incorrect attempts. Please request a new OTP."

  Scenario: Verifying an incorrect OTP
    Given a client calls POST /api/auth/verify-otp
    When the provided code does not match the stored OTP and attempts are below 5
    Then the stored OTP attempts are incremented by 1
    And the response status is 400
    And the response contains success false
    And the response message reports the remaining attempts using the singular word "attempt" when one attempt remains and "attempts" otherwise

  Scenario: Verifying a correct OTP
    Given a client calls POST /api/auth/verify-otp
    When the provided code matches the stored OTP and the OTP has not expired and attempts are below 5
    Then the user account is marked as verified
    And the stored OTP fields are cleared
    And the response status is 201
    And the response contains success true
    And the response message is "Email verified successfully. You can now login."

  Scenario: OTP verification fails unexpectedly
    Given a client calls POST /api/auth/verify-otp
    When an unexpected error occurs during verification
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error during OTP verification"

  Scenario: Registering with invalid details
    Given a client calls POST /api/auth/register
    When the name, email or password fails the registration input validation
    Then the response status is 400
    And the response contains success false
    And the response message is the validation error returned by the registration input validation

  Scenario: Registering with an email that already exists
    Given a client calls POST /api/auth/register
    When the request details pass input validation
    And a user already exists with the normalized email
    Then the response status is 409
    And the response contains success false
    And the response message is "Email is already registered"

  Scenario: Registering a new account successfully
    Given a client calls POST /api/auth/register
    When the request details pass input validation
    And no user exists with the normalized email
    Then the password is hashed before storage
    And a new user is created with the trimmed name and normalized email
    And an access token is generated
    And a refresh token cookie is issued
    And the response status is 201
    And the response contains success true
    And the response message is "Registration successful"
    And the response contains the access token and the public user details

  Scenario: Registration fails unexpectedly
    Given a client calls POST /api/auth/register
    When an unexpected error occurs during registration
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error during registration"
    And the response includes the error detail message

  Scenario: Logging in with invalid details
    Given a client calls POST /api/auth/login
    When the email or password fails the login input validation
    Then the response status is 400
    And the response contains success false
    And the response message is the validation error returned by the login input validation

  Scenario: Logging in with an unknown email
    Given a client calls POST /api/auth/login
    When the request details pass input validation
    And no verified user exists with the normalized email
    Then the response status is 401
    And the response contains success false
    And the response message is "Invalid email or password"

  Scenario: Logging in with a wrong password
    Given a client calls POST /api/auth/login
    When the request details pass input validation
    And a verified user exists with the normalized email
    And the provided password does not match the stored password
    Then the response status is 401
    And the response contains success false
    And the response message is "Invalid email or password"

  Scenario: Logging in as an account that is not verified
    Given a client calls POST /api/auth/login
    When the request details pass input validation
    And the matching user record is marked as not verified
    Then the user is not treated as a valid account
    And the response status is 401
    And the response message is "Invalid email or password"

  Scenario: Logging in successfully
    Given a client calls POST /api/auth/login
    When the request details pass input validation
    And a verified user exists with the normalized email
    And the provided password matches the stored password
    Then an access token is generated
    And a refresh token cookie is issued
    And the response status is 200
    And the response contains success true
    And the response message is "Login successful"
    And the response contains the access token and the public user details

  Scenario: Logging in with remember me enabled
    Given a client calls POST /api/auth/login
    When the request body sets rememberMe to true
    And the credentials are valid
    Then the refresh token cookie lifetime is extended
    And the stored refresh token lifetime is extended

  Scenario: Login fails unexpectedly
    Given a client calls POST /api/auth/login
    When an unexpected error occurs during login
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error during login"

  Scenario: Refreshing a token without a refresh cookie
    Given a client calls POST /api/auth/refresh
    When the request contains no refresh token cookie
    Then the response status is 401
    And the response contains success false
    And the response message is "Refresh token is required"

  Scenario: Refreshing a token that is invalid or expired
    Given a client calls POST /api/auth/refresh
    When the refresh token cookie fails signature or expiry verification
    Then the refresh token cookie is cleared
    And the response status is 401
    And the response contains success false
    And the response message is "Invalid or expired refresh token"

  Scenario: Refreshing a token that is not stored in the database
    Given a client calls POST /api/auth/refresh
    When the refresh token signature is valid
    And no matching non-revoked, non-expired stored token is found for the user
    Then all sessions for that user are revoked
    And the refresh token cookie is cleared
    And the response status is 401
    And the response contains success false
    And the response message is "Refresh token has been revoked"

  Scenario: Refreshing a token whose user no longer exists
    Given a client calls POST /api/auth/refresh
    When a matching stored refresh token is found
    And the user for that token no longer exists
    Then the refresh token cookie is cleared
    And the response status is 401
    And the response contains success false
    And the response message is "User no longer exists"

  Scenario: Refreshing a valid token successfully
    Given a client calls POST /api/auth/refresh
    When a matching stored non-revoked, non-expired refresh token is found
    And the user still exists
    Then the used refresh token is marked as revoked
    And a new access token is generated
    And a new refresh token cookie is issued
    And the response status is 200
    And the response contains success true
    And the response message is "Access token refreshed"
    And the response contains the new access token and the public user details

  Scenario: Logging out with a valid refresh cookie
    Given an authenticated client calls POST /api/auth/logout
    When the refresh token cookie is valid and a matching stored token exists
    Then that stored refresh token is marked as revoked
    And the refresh token cookie is cleared
    And the response status is 200
    And the response contains success true
    And the response message is "Logout successful"

  Scenario: Logging out with an expired or invalid refresh cookie
    Given a client calls POST /api/auth/logout
    When the refresh token cookie is expired or invalid
    Then the refresh token cookie is still cleared
    And the response status is 200
    And the response contains success true
    And the response message is "Logout successful"

  Scenario: Logging out without a refresh cookie
    Given a client calls POST /api/auth/logout
    When the request contains no refresh token cookie
    Then the refresh token cookie is cleared
    And the response status is 200
    And the response contains success true
    And the response message is "Logout successful"

  Scenario: Logout fails unexpectedly
    Given a client calls POST /api/auth/logout
    When an unexpected error occurs during logout
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error during logout"

  Scenario: Requesting a password reset with an invalid email
    Given a client calls POST /api/auth/forgot-password
    When the email is missing or is not a valid email address
    Then the response status is 400
    And the response contains success false
    And the response message is "A valid email is required"

  Scenario: Requesting a password reset for an email that is not registered
    Given a client calls POST /api/auth/forgot-password
    When a valid email is provided
    And no user exists with that normalized email
    Then no reset code is stored and no reset email is sent
    And the response status is 200
    And the response contains success true
    And the response message is "If this email is registered, a reset code has been sent."

  Scenario: Requesting a password reset for a registered email
    Given a client calls POST /api/auth/forgot-password
    When a valid email is provided
    And a user exists with that normalized email
    Then a new OTP code and expiry time are saved on the user with 0 attempts
    And a reset email is sent with the subject "Reset Your DevSure Password" and the heading "Password Reset Code"
    And the response status is 200
    And the response contains success true
    And the response message is "If this email is registered, a reset code has been sent."

  Scenario: Forgot password fails unexpectedly
    Given a client calls POST /api/auth/forgot-password
    When an unexpected error occurs while processing the request
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error"

  Scenario: Resetting a password without all required fields
    Given a client calls POST /api/auth/reset-password
    When the email, OTP code or new password is missing
    Then the response status is 400
    And the response contains success false
    And the response message is "Email, OTP code, and new password are required"

  Scenario: Resetting a password with a new password that is too short
    Given a client calls POST /api/auth/reset-password
    When all required fields are provided
    And the new password is shorter than 6 characters
    Then the response status is 400
    And the response contains success false
    And the response message is "New password must be at least 6 characters"

  Scenario: Resetting a password when no OTP record exists
    Given a client calls POST /api/auth/reset-password
    When a valid email, OTP code and new password are provided
    And no user with a stored OTP exists for the normalized email
    Then the response status is 400
    And the response contains success false
    And the response message is "OTP expired or not found. Please request a new one."

  Scenario: Resetting a password with an expired OTP
    Given a client calls POST /api/auth/reset-password
    When the stored OTP expiry time is before the current time
    Then the stored OTP fields are cleared and attempts are reset to 0
    And the response status is 400
    And the response contains success false
    And the response message is "OTP has expired. Please request a new one."

  Scenario: Resetting a password after too many failed attempts
    Given a client calls POST /api/auth/reset-password
    When the stored OTP attempts are 5 or more
    Then the stored OTP fields are cleared and attempts are reset to 0
    And the response status is 400
    And the response contains success false
    And the response message is "Too many incorrect attempts. Please request a new OTP."

  Scenario: Resetting a password with an incorrect OTP
    Given a client calls POST /api/auth/reset-password
    When the provided code does not match the stored OTP and attempts are below 5
    Then the stored OTP attempts are incremented by 1
    And the response status is 400
    And the response contains success false
    And the response message reports the remaining attempts using the singular word "attempt" when one attempt remains and "attempts" otherwise

  Scenario: Resetting a password with a correct OTP
    Given a client calls POST /api/auth/reset-password
    When the provided code matches the stored OTP and the OTP has not expired and attempts are below 5
    Then the new password is hashed and stored on the user
    And the stored OTP fields are cleared
    And the request is treated as successful

  Scenario: Fetching the profile of an authenticated user
    Given an authenticated client calls GET /api/auth/profile
    When the request is authorized
    Then the response status is 200
    And the response contains success true
    And the response message is "Profile fetched successfully"
    And the response returns the authenticated user details

  Scenario: Changing the password without all required fields
    Given an authenticated client calls PUT /api/auth/change-password
    When the current password or the new password is missing
    Then the response status is 400
    And the response contains success false
    And the response message is "Current password and new password are required"

  Scenario: Changing the password to a value that is too short
    Given an authenticated client calls PUT /api/auth/change-password
    When both passwords are provided
    And the new password is shorter than 6 characters
    Then the response status is 400
    And the response contains success false
    And the response message is "New password must be at least 6 characters long"

  Scenario: Changing the password to the same value as the current password
    Given an authenticated client calls PUT /api/auth/change-password
    When both passwords are provided
    And the new password is identical to the current password
    Then the response status is 400
    And the response contains success false
    And the response message is "New password must be different from current password"

  Scenario: Changing the password when the current password is incorrect
    Given an authenticated client calls PUT /api/auth/change-password
    When the provided current password does not match the stored password
    Then the response status is 401
    And the response contains success false
    And the response message is "Current password is incorrect"

  Scenario: Changing the password for a user that no longer exists
    Given an authenticated client calls PUT /api/auth/change-password
    When valid password values are provided
    And no user is found for the authenticated user id
    Then the response status is 404
    And the response contains success false
    And the response message is "User not found"

  Scenario: Changing the password successfully
    Given an authenticated client calls PUT /api/auth/change-password
    When the current password matches the stored password
    And the new password is different and at least 6 characters long
    Then the new password is hashed and saved
    And all sessions for the user are revoked
    And the refresh token cookie is cleared
    And the response status is 200
    And the response contains success true
    And the response message is "Password changed successfully. Please login again."

  Scenario: Change password fails unexpectedly
    Given an authenticated client calls PUT /api/auth/change-password
    When an unexpected error occurs while changing the password
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error"

  Scenario: Listing the active sessions of an authenticated user
    Given an authenticated client calls GET /api/auth/sessions
    When the request is authorized
    Then only sessions for that user that are not revoked and not expired are returned
    And the sessions are sorted by creation date with the newest first
    And each session includes its id, user agent, IP address, creation date and expiry date
    And the response status is 200
    And the response contains success true

  Scenario: Listing sessions fails unexpectedly
    Given an authenticated client calls GET /api/auth/sessions
    When an unexpected error occurs while listing sessions
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error"

  Scenario: Revoking all sessions of an authenticated user
    Given an authenticated client calls DELETE /api/auth/sessions
    When the request is authorized
    Then all sessions for that user are revoked
    And the refresh token cookie is cleared
    And the response status is 200
    And the response contains success true
    And the response message is "All sessions revoked successfully"

  Scenario: Revoking all sessions fails unexpectedly
    Given an authenticated client calls DELETE /api/auth/sessions
    When an unexpected error occurs while revoking sessions
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error"

  Scenario: Revoking a session that does not belong to the authenticated user
    Given an authenticated client calls DELETE /api/auth/sessions/:id
    When no session exists with that id for the authenticated user
    Then the response status is 404
    And the response contains success false
    And the response message is "Session not found"

  Scenario: Revoking a single session successfully
    Given an authenticated client calls DELETE /api/auth/sessions/:id
    When a session exists with that id for the authenticated user
    Then that session is marked as revoked
    And the response status is 200
    And the response contains success true
    And the response message is "Session revoked successfully"

  Scenario: Revoking a single session fails unexpectedly
    Given an authenticated client calls DELETE /api/auth/sessions/:id
    When an unexpected error occurs while revoking the session
    Then the response status is 500
    And the response contains success false
    And the response message is "Internal server error"