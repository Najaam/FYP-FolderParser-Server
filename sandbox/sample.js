// Auto-generated sandbox source file for DevSure test execution.

// This file is written inside the backend project's sandbox folder.

// It is overwritten on every generation/execution.


// Safe dynamic dependency mocks for sandbox execution.
// Imported or referenced services/helpers are converted into mocks automatically.

function createMockUser(overrides = {}) {
  return {
    _id: "123",
    id: "123",
    fullName: "John Doe",
    name: "John Doe",
    email: "john@example.com",
    role: "user",
    createdAt: new Date(),
    ...overrides
  };
}

function createMockVenue(overrides = {}) {
  return {
    _id: "venue123",
    id: "venue123",
    name: "Grand Hall",
    description: "A premium event venue",
    location: "Karachi",
    capacity: 200,
    pricePerHour: 5000,
    amenities: ["Parking", "AC", "WiFi"],
    images: ["venue.jpg"],
    createdBy: "user123",
    ...overrides
  };
}

function createMockBooking(overrides = {}) {
  return {
    _id: "booking123",
    id: "booking123",
    venue: "venue123",
    user: "user123",
    date: "2026-01-01",
    startTime: "10:00",
    endTime: "12:00",
    status: "pending",
    totalAmount: 10000,
    ...overrides
  };
}

function createMockPayment(overrides = {}) {
  return {
    _id: "payment123",
    id: "payment123",
    booking: "booking123",
    amount: 10000,
    status: "paid",
    method: "card",
    ...overrides
  };
}

function createDomainMock(serviceName, payload = {}) {
  if (/venue/i.test(serviceName)) {
    return createMockVenue(payload);
  }

  if (/booking/i.test(serviceName)) {
    return createMockBooking(payload);
  }

  if (/payment/i.test(serviceName)) {
    return createMockPayment(payload);
  }

  return createMockUser(payload);
}

function createAutoMockFunction(name) {
  return jest.fn((...args) => {
    if (/token/i.test(name)) {
      return "mock-token";
    }

    if (/id/i.test(name)) {
      return "123";
    }

    if (/hash/i.test(name)) {
      return "mock-hash";
    }

    if (/compare/i.test(name)) {
      return true;
    }

    return "mock-value";
  });
}

function createAutoMockService(serviceName) {
  const serviceTarget = {};

  return new Proxy(serviceTarget, {
    get(target, property) {
      if (property in target) {
        return target[property];
      }

      const methodName = String(property);

      target[property] = jest.fn(async (payload = {}) => {
        const id =
          typeof payload === "string"
            ? payload
            : payload?._id ||
              payload?.id ||
              payload?.userId ||
              payload?.venueId ||
              "123";

        if (/getAll|findAll|list|fetchAll/i.test(methodName)) {
          return [createDomainMock(serviceName)];
        }

        if (/get.*ById|find.*ById|getProfile|profile|details/i.test(methodName)) {
          if (!id || id === "invalid" || id === "not-found") {
            if (/profile/i.test(methodName)) {
              throw new Error("User not found");
            }

            return null;
          }

          return createDomainMock(serviceName, { _id: id, id });
        }

        if (/create|register|add/i.test(methodName)) {
          if (payload?.role === "admin" && /auth/i.test(serviceName)) {
            throw new Error("Invalid role");
          }

          return createDomainMock(serviceName, payload);
        }

        if (/login|signin/i.test(methodName)) {
          if (
            payload?.email === "invalid-email" ||
            payload?.password === "wrong-password"
          ) {
            throw new Error("Authentication failed");
          }

          return createMockUser({
            email: payload?.email || "john@example.com"
          });
        }

        if (/update|edit/i.test(methodName)) {
          if (!id || id === "not-found") {
            if (/venue/i.test(serviceName)) {
              throw new Error("Venue not found");
            }

            throw new Error("Record not found");
          }

          return createDomainMock(serviceName, {
            _id: id,
            id,
            ...payload
          });
        }

        if (/delete|remove/i.test(methodName)) {
          if (!id || id === "not-found") {
            return false;
          }

          return true;
        }

        if (/cancel/i.test(methodName)) {
          if (!id || id === "not-found") {
            throw new Error("Record not found");
          }

          return {
            success: true,
            message: "Cancelled successfully"
          };
        }

        return {
          success: true,
          message: "mock success",
          data: createDomainMock(serviceName, payload)
        };
      });

      return target[property];
    }
  });
}

const generateAccessToken = createAutoMockFunction("generateAccessToken");
const issueRefreshToken = createAutoMockFunction("issueRefreshToken");
const verifyRefreshToken = createAutoMockFunction("verifyRefreshToken");
const compareRefreshToken = createAutoMockFunction("compareRefreshToken");

const fs = {
  promises: {
    readFile: jest.fn(async () => ""),
    writeFile: jest.fn(async () => undefined),
    mkdir: jest.fn(async () => undefined),
    readdir: jest.fn(async () => []),
    stat: jest.fn(async () => ({ isDirectory: () => false, isFile: () => true }))
  },
  existsSync: jest.fn(() => true),
  statSync: jest.fn(() => ({ isDirectory: () => true, isFile: () => false })),
  writeFileSync: jest.fn(),
  readFileSync: jest.fn(() => "")
};

const path = require("path");

const fetch = jest.fn(async () => ({
  ok: true,
  status: 200,
  json: async () => ({ success: true }),
  text: async () => "mock text"
}));


async function sendOtp(req, res) {
  try {
    const { name, email, password, _resend } = req.body;
    const normalizedEmail = email?.toLowerCase().trim();

    if (!normalizedEmail) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    let finalName, finalHashedPassword;

    if (_resend) {
      // Resend — find the existing pending user
      const pendingUser = await User.findOne({
        email: normalizedEmail,
        isVerified: false
      }).select("+pendingName +pendingHashedPassword +otp +otpExpiresAt +otpAttempts");

      if (!pendingUser) {
        return res.status(400).json({
          success: false,
          message: "No pending registration found. Please register again."
        });
      }

      finalName = pendingUser.pendingName;
      finalHashedPassword = pendingUser.pendingHashedPassword;
    } else {
      // New registration — validate full input
      const validationError = validateAuthInput({ name, email, password }, "register");
      if (validationError) {
        return res.status(400).json({ success: false, message: validationError });
      }

      // Check if a verified account already exists
      const existingVerified = await User.findOne({ email: normalizedEmail, isVerified: true });
      if (existingVerified) {
        return res.status(409).json({
          success: false,
          message: "Email is already registered"
        });
      }

      finalName = name.trim();
      finalHashedPassword = await bcrypt.hash(password, 12);
    }

    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    // Upsert — create or update the pending user record
    await User.findOneAndUpdate(
      { email: normalizedEmail, isVerified: false },
      {
        $set: {
          name: finalName,
          password: finalHashedPassword,
          otp: code,
          otpExpiresAt: expiresAt,
          otpAttempts: 0
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    let emailSent = true;
    try {
      await sendOtpEmail({ to: normalizedEmail, name: finalName, otp: code });
    } catch (mailErr) {
      emailSent = false;
      console.warn("⚠️ [SMTP Warning] Could not send email via Gmail:", mailErr.message);
      console.log(`\n========================================`);
      console.log(`🔑 DEV OTP CODE FOR [${normalizedEmail}]: ${code}`);
      console.log(`========================================\n`);
    }

    return res.status(200).json({
      success: true,
      message: emailSent
        ? "OTP sent successfully. Please check your email."
        : `Email delivery failed (check terminal for OTP: ${code})`,
      devOtp: process.env.NODE_ENV !== "production" ? code : undefined
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to send OTP. Please try again."
    });
  }
}

async function verifyOtp(req, res) {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        success: false,
        message: "Email and OTP code are required"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Find the pending user with OTP fields
    const user = await User.findOne({
      email: normalizedEmail,
      isVerified: false
    }).select("+otp +otpExpiresAt +otpAttempts +password");

    if (!user || !user.otp) {
      return res.status(400).json({
        success: false,
        message: "OTP expired or not found. Please request a new one."
      });
    }

    // Check expiry
    if (user.otpExpiresAt < new Date()) {
      user.clearOtp();
      await user.save();
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one."
      });
    }

    // Max 5 attempts
    if (user.otpAttempts >= 5) {
      user.clearOtp();
      await user.save();
      return res.status(400).json({
        success: false,
        message: "Too many incorrect attempts. Please request a new OTP."
      });
    }

    // Wrong code — increment attempts
    if (user.otp !== code.trim()) {
      user.otpAttempts += 1;
      await user.save();
      const remaining = 5 - user.otpAttempts;
      return res.status(400).json({
        success: false,
        message: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
      });
    }

    // OTP correct — activate account, clear OTP fields
    user.isVerified = true;
    user.clearOtp();
    await user.save();

    return res.status(201).json({
      success: true,
      message: "Email verified successfully. You can now login."
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during OTP verification"
    });
  }
}

async function register(req, res) {
  try {
    const { name, email, password } = req.body;
    const validationError = validateAuthInput({ name, email, password }, "register");

    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword
    });

    const accessToken = generateAccessToken(user);
    await issueRefreshToken(res, user, req);

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      accessToken,
      user: toPublicUser(user)
    });
  } catch (error) {
    console.error("Register error:", error.message);
    console.error("Register error stack:", error.stack);
    return res.status(500).json({
      success: false,
      message: "Internal server error during registration",
      detail: error.message
    });
  }
}

async function login(req, res) {
  try {
    const { email, password, rememberMe = false } = req.body;
    const validationError = validateAuthInput({ email, password }, "login");

    if (validationError) {
      return res.status(400).json({ success: false, message: validationError });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      $or: [{ isVerified: true }, { isVerified: { $exists: false } }]
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const accessToken = generateAccessToken(user);

    // Pass rememberMe — controls cookie maxAge and DB token TTL
    await issueRefreshToken(res, user, req, null, Boolean(rememberMe));

    return res.status(200).json({
      success: true,
      message: "Login successful",
      accessToken,
      user: toPublicUser(user)
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during login"
    });
  }
}

async function refresh(req, res) {
  try {
    const rawToken = req.cookies?.[refreshCookieName];

    if (!rawToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token is required"
      });
    }

    // 1. Verify the JWT signature and expiry
    let decoded;
    try {
      decoded = verifyRefreshToken(rawToken);
    } catch (err) {
      res.clearCookie(refreshCookieName, getCookieOptions());
      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token"
      });
    }

    // 2. Find the matching token document in the DB
    //    We query all non-expired docs for this user, then bcrypt-compare
    //    to find the exact match (avoids storing the raw token in the DB).
    const candidateDocs = await RefreshToken.find({
      userId: decoded.sub,
      revoked: false,
      expiresAt: { $gt: new Date() }
    }).lean();

    let matchedDoc = null;
    for (const doc of candidateDocs) {
      const matches = await compareRefreshToken(rawToken, doc.tokenHash);
      if (matches) {
        matchedDoc = doc;
        break;
      }
    }

    if (!matchedDoc) {
      // Token not in DB — possible reuse attack: revoke all sessions for safety
      await RefreshToken.revokeAllForUser(decoded.sub);
      res.clearCookie(refreshCookieName, getCookieOptions());
      return res.status(401).json({
        success: false,
        message: "Refresh token has been revoked"
      });
    }

    // 3. Revoke the consumed token (rotation — each token is single-use)
    await RefreshToken.findByIdAndUpdate(matchedDoc._id, { $set: { revoked: true } });

    // 4. Load user and issue a new pair
    const user = await User.findById(decoded.sub);

    if (!user) {
      res.clearCookie(refreshCookieName, getCookieOptions());
      return res.status(401).json({
        success: false,
        message: "User no longer exists"
      });
    }

    const accessToken = generateAccessToken(user);
    await issueRefreshToken(res, user, req, matchedDoc._id);

    return res.status(200).json({
      success: true,
      message: "Access token refreshed",
      accessToken,
      user: toPublicUser(user)
    });
  } catch (error) {
    console.error("Refresh error:", error);
    res.clearCookie(refreshCookieName, getCookieOptions());
    return res.status(401).json({
      success: false,
      message: "Invalid or expired refresh token"
    });
  }
}

async function logout(req, res) {
  try {
    const rawToken = req.cookies?.[refreshCookieName];

    if (rawToken) {
      try {
        const decoded = verifyRefreshToken(rawToken);

        // Find and revoke the specific token being used
        const candidateDocs = await RefreshToken.find({
          userId: decoded.sub,
          revoked: false,
          expiresAt: { $gt: new Date() }
        }).lean();

        for (const doc of candidateDocs) {
          const matches = await compareRefreshToken(rawToken, doc.tokenHash);
          if (matches) {
            await RefreshToken.findByIdAndUpdate(doc._id, { $set: { revoked: true } });
            break;
          }
        }
      } catch (_err) {
        // Expired/invalid token — still clear the cookie
      }
    }

    res.clearCookie(refreshCookieName, getCookieOptions());
    return res.status(200).json({ success: true, message: "Logout successful" });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during logout"
    });
  }
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ success: false, message: "A valid email is required" });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Find any existing user by email. Password resets should work for
    // verified accounts and legacy/unverified accounts that still exist.
    const user = await User.findOne({ email: normalizedEmail });

    // Always return success — don't reveal if email exists (security)
    if (!user) {
      return res.status(200).json({
        success: true,
        message: "If this email is registered, a reset code has been sent."
      });
    }

    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    // Store OTP on the user document directly
    await User.findByIdAndUpdate(
      user._id,
      {
        $set: {
          otp: code,
          otpExpiresAt: expiresAt,
          otpAttempts: 0
        }
      },
      { new: true }
    );

    console.log("ForgotPassword — OTP saved for:", normalizedEmail, "code:", code);

    await sendOtpEmail({
      to: normalizedEmail,
      name: user.name,
      otp: code,
      subject: "Reset Your DevSure Password",
      heading: "Password Reset Code"
    });

    return res.status(200).json({
      success: true,
      message: "If this email is registered, a reset code has been sent."
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

async function resetPassword(req, res) {
  try {
    const { email, code, newPassword } = req.body;

    if (!email || !code || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Email, OTP code, and new password are required"
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail })
      .select("+otp +otpExpiresAt +otpAttempts +password");

    console.log("Reset password - user found:", user?.email, "otp:", user?.otp, "expires:", user?.otpExpiresAt);

    if (!user || !user.otp) {
      return res.status(400).json({
        success: false,
        message: "OTP expired or not found. Please request a new one."
      });
    }

    // Check expiry
    if (user.otpExpiresAt < new Date()) {
      await User.findByIdAndUpdate(user._id, {
        $set: { otp: null, otpExpiresAt: null, otpAttempts: 0 }
      });
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one."
      });
    }

    // Max 5 attempts
    if (user.otpAttempts >= 5) {
      await User.findByIdAndUpdate(user._id, {
        $set: { otp: null, otpExpiresAt: null, otpAttempts: 0 }
      });
      return res.status(400).json({
        success: false,
        message: "Too many incorrect attempts. Please request a new OTP."
      });
    }

    // Wrong code
    if (user.otp !== code.trim()) {
      await User.findByIdAndUpdate(user._id, {
        $inc: { otpAttempts: 1 }
      });
      const remaining = 5 - (user.otpAttempts + 1);
      return res.status(400).json({
        success: false,
        message: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
      });
    }

    // OTP correct — update password and clear OTP
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await User.findByIdAndUpdate(user._id, {
      $set: {
        password: hashedPassword,
        otp: null,
        otpExpiresAt: null,
        otpAttempts: 0
      }
    });

    // Revoke all sessions for security
    await RefreshToken.revokeAllForUser(user._id);

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. You can now sign in."
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

function profile(req, res) {
  return res.status(200).json({
    success: true,
    message: "Profile fetched successfully",
    user: req.user
  });
}

async function saveWorkspaceName(req, res) {
  const workspaceName = typeof req.body?.workspaceName === "string"
    ? req.body.workspaceName.trim()
    : "";
  if (workspaceName.length < 2 || workspaceName.length > 80) {
    return res.status(400).json({
      success: false,
      message: "Workspace name must be between 2 and 80 characters"
    });
  }

  try {
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { workspaceName } },
      { new: true, runValidators: true }
    );
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    return res.status(200).json({
      success: true,
      message: "Workspace created successfully",
      user: toPublicUser(user)
    });
  } catch (error) {
    console.error("Save workspace name error:", error.message);
    return res.status(500).json({ success: false, message: "Could not create your workspace" });
  }
}

async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required"
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long"
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from current password"
      });
    }

    const user = await User.findById(req.user.id).select("+password");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const passwordMatches = await bcrypt.compare(currentPassword, user.password);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect"
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    // Revoke all sessions — user must login again with new password
    await RefreshToken.revokeAllForUser(req.user.id);
    res.clearCookie(refreshCookieName, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: "Password changed successfully. Please login again."
    });
  } catch (error) {
    console.error("Change password error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}

async function listSessions(req, res) {
  try {
    const sessions = await RefreshToken.find({
      userId: req.user.id,
      revoked: false,
      expiresAt: { $gt: new Date() }
    })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      sessions: sessions.map((s) => ({
        id: s._id.toString(),
        userAgent: s.userAgent,
        ipAddress: s.ipAddress,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt
      }))
    });
  } catch (error) {
    console.error("List sessions error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}

async function revokeAllSessions(req, res) {
  try {
    await RefreshToken.revokeAllForUser(req.user.id);
    res.clearCookie(refreshCookieName, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: "All sessions revoked successfully"
    });
  } catch (error) {
    console.error("Revoke all sessions error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}

async function revokeSession(req, res) {
  try {
    const tokenDoc = await RefreshToken.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!tokenDoc) {
      return res.status(404).json({
        success: false,
        message: "Session not found"
      });
    }

    tokenDoc.revoked = true;
    await tokenDoc.save();

    return res.status(200).json({
      success: true,
      message: "Session revoked successfully"
    });
  } catch (error) {
    console.error("Revoke session error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}


module.exports = module.exports || {};


if (typeof generateAccessToken !== "undefined") {
  module.exports.generateAccessToken = generateAccessToken;
}

if (typeof issueRefreshToken !== "undefined") {
  module.exports.issueRefreshToken = issueRefreshToken;
}

if (typeof verifyRefreshToken !== "undefined") {
  module.exports.verifyRefreshToken = verifyRefreshToken;
}

if (typeof compareRefreshToken !== "undefined") {
  module.exports.compareRefreshToken = compareRefreshToken;
}


if (typeof sendOtp !== "undefined") {
  module.exports.sendOtp = sendOtp;
}

if (typeof verifyOtp !== "undefined") {
  module.exports.verifyOtp = verifyOtp;
}

if (typeof register !== "undefined") {
  module.exports.register = register;
}

if (typeof login !== "undefined") {
  module.exports.login = login;
}

if (typeof refresh !== "undefined") {
  module.exports.refresh = refresh;
}

if (typeof logout !== "undefined") {
  module.exports.logout = logout;
}

if (typeof forgotPassword !== "undefined") {
  module.exports.forgotPassword = forgotPassword;
}

if (typeof resetPassword !== "undefined") {
  module.exports.resetPassword = resetPassword;
}

if (typeof profile !== "undefined") {
  module.exports.profile = profile;
}

if (typeof saveWorkspaceName !== "undefined") {
  module.exports.saveWorkspaceName = saveWorkspaceName;
}

if (typeof changePassword !== "undefined") {
  module.exports.changePassword = changePassword;
}

if (typeof listSessions !== "undefined") {
  module.exports.listSessions = listSessions;
}

if (typeof revokeAllSessions !== "undefined") {
  module.exports.revokeAllSessions = revokeAllSessions;
}

if (typeof revokeSession !== "undefined") {
  module.exports.revokeSession = revokeSession;
}