const express = require("express");
const router = express.Router();
const { register, login, getMe, googleLogin, changePassword } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

router.post("/auth/register", register);
router.post("/auth/login", login);
router.post("/auth/google-login", googleLogin);
router.put("/auth/change-password", authenticate, changePassword);
router.get("/auth/me", authenticate, getMe);

module.exports = router;
