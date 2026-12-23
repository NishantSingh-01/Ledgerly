import { Router } from "express";
import { Getme, login, register } from "./auth.controller.js";
import { authMiddleware } from "../../middleware/auth.middleware.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get('/me' , authMiddleware,Getme)

export default router;